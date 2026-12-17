import { ingest } from "../src/worker";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { pool } from "../src/auth";
const base = "http://127.0.0.1:39172";
assert.equal(process.env.POSTPERCH_ORIGIN, base);
assert.equal(
  process.env.DATABASE_URL,
  "postgres://pp@127.0.0.1:55472/postgres",
);
const resource = base + "/mcp",
  redirect_uri = "http://127.0.0.1:41414/callback";
const post = (body: any, headers = {}) => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
});
const res = await fetch(resource, post({}));
assert.equal(res.status, 401);
console.log(res.headers.get("www-authenticate"));
const rm = await fetch(base + "/.well-known/oauth-protected-resource/mcp");
assert.equal(rm.status, 200);
const meta = await rm.json();
assert.equal(meta.resource, resource);
const server = await (
  await fetch(base + "/.well-known/oauth-authorization-server/api/auth")
).json();
console.log(server.issuer, server.registration_endpoint);
const reg = await fetch(
  server.registration_endpoint,
  post({
    client_name: "PostPerch test",
    redirect_uris: [redirect_uri],
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    scope: "mail offline_access",
  }),
);
const client = await reg.json();
assert.ok(client.client_id, JSON.stringify(client));
const verifier = randomBytes(48).toString("base64url");
const params = new URLSearchParams({
  client_id: client.client_id,
  redirect_uri,
  response_type: "code",
  resource,
  scope: "mail offline_access",
  state: "teststate",
  code_challenge_method: "S256",
  code_challenge: createHash("sha256").update(verifier).digest("base64url"),
});
const url = server.authorization_endpoint + "?" + params;
async function authorize(cookie = "") {
  const r = await fetch(url, {
    redirect: "manual",
    headers: { cookie, accept: "text/html" },
  });
  if (!r.headers.has("location"))
    throw Error(r.status + " " + (await r.text()).slice(0, 220));
  return new URL(r.headers.get("location")!, base);
}
const login = await authorize();
assert.equal(
  login.pathname,
  "/connect/login",
  login.searchParams.get("error_description") || "login",
);
assert.equal((await fetch(login)).status, 200);
assert.equal((await fetch(login + "&state=changed")).status, 400);
for (const path of ["/llms.txt", "/llm.txt"]) {
  const guide = await (await fetch(base + path)).text();
  assert.match(guide, /list_inboxes/);
  assert.ok(guide.includes("codex mcp add postperch --url " + base + "/mcp"));
  assert.ok(guide.includes(base + "/?start=agent"));
}
let link = "";
const forwarded: any[] = [];
const ses = Bun.serve({
  hostname: "127.0.0.1",
  port: 39173,
  async fetch(r) {
    const message = await r.json();
    if (message.ReplyToAddresses) forwarded.push(message);
    else link = message.Content.Simple.Body.Text.Data.split("\n")[1];
    return Response.json({ MessageId: "mock" });
  },
});
const magic = await fetch(
  base + "/api/auth/sign-in/magic-link",
  post(
    { email: "agent@example.test", callbackURL: login.pathname + login.search },
    { origin: base },
  ),
);
assert.equal(magic.status, 200);
const { forwardSupport } = await import("../src/support");
process.env.SUPPORT_DESTINATION = "operator@example.test";
const sample = Buffer.from(
  "From: Sender <sender@example.org>\r\nSubject: Sample\r\n\r\nTest request",
);
await forwardSupport(sample, ["agent@127.0.0.1"], "unrelated");
assert.equal(forwarded.length, 0);
for (const role of ["support", "privacy", "security", "abuse"]) {
  for (let i = 0; i < 2; i++)
    await forwardSupport(sample, [role + "@127.0.0.1"], role);
}
assert.equal(forwarded.length, 4);
for (const msg of forwarded) {
  assert.deepEqual(msg.Destination.ToAddresses, ["operator@example.test"]);
  assert.deepEqual(msg.ReplyToAddresses, ["sender@example.org"]);
  assert.match(msg.Content.Simple.Body.Text.Data, /Test request/);
}
console.log("PASS support routing, private destination, duplicate suppression");
ses.stop();
assert.equal(new URL(link).origin, base);
const verified = await fetch(link, { redirect: "manual" });
const cookie = verified.headers
  .getSetCookie()
  .map((s) => s.split(";")[0])
  .join("; ");
assert.equal(
  new URL(verified.headers.get("location")!, base).pathname,
  "/connect/login",
);
assert.ok(cookie.includes("session_token"));
const consent = await authorize(cookie);
assert.equal(consent.pathname, "/connect/consent");
const headers = { cookie, origin: base };
const query = consent.search.slice(1);
assert.equal(
  (
    await fetch(
      base + "/connect/approve",
      post(
        { accept: true, query: query + "&scope=other", name: "bad" },
        headers,
      ),
    )
  ).status,
  400,
);
const denial = await (
  await fetch(
    base + "/connect/approve",
    post({ accept: false, query }, headers),
  )
).json();
assert.equal(new URL(denial.url).searchParams.get("error"), "access_denied");
const approval = await fetch(
  base + "/connect/approve",
  post({ accept: true, query, name: "test-agent" }, headers),
);
const body = await approval.json();
assert.ok(body.url, JSON.stringify(body));
const cb = new URL(body.url);
assert.equal(cb.searchParams.get("state"), "teststate");
const code = cb.searchParams.get("code")!;
assert.ok(code, cb.pathname);
const token = await fetch(server.token_endpoint, {
  method: "POST",
  body: new URLSearchParams({
    client_id: client.client_id,
    redirect_uri,
    code,
    code_verifier: verifier,
    grant_type: "authorization_code",
    resource,
  }),
});
const credentials = await token.json();
assert.ok(credentials.access_token, JSON.stringify(credentials));
const call = (name: string, args = {}) =>
  fetch(
    resource,
    post(
      {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name, arguments: args },
      },
      {
        authorization: "Bearer " + credentials.access_token,
        accept: "application/json, text/event-stream",
      },
    ),
  );
const r = await call("list_inboxes");
assert.equal(r.status, 200);
assert.match(await r.text(), /test-agent@/);
const refresh = await fetch(server.token_endpoint, {
  method: "POST",
  body: new URLSearchParams({
    client_id: client.client_id,
    grant_type: "refresh_token",
    refresh_token: credentials.refresh_token,
    resource,
  }),
});
assert.equal(refresh.status, 200);
credentials.access_token = (await refresh.json()).access_token;
const other = await (
  await fetch(base + "/v1/inboxes", post({ name: "another-agent" }, headers))
).json();
assert.doesNotMatch(await (await call("list_inboxes")).text(), /another-agent/);
assert.match(
  await (await call("list_messages", { inbox_id: other.id })).text(),
  /Out of scope/,
);
const addr = "test-agent@mail.postperch.xyz";
await ingest(
  Buffer.from(
    "From: Example <test@example.org>\r\nTo: " +
      addr +
      "\r\nSubject: Verify your email\r\n\r\nYour test code is 482916",
  ),
  [addr],
  "oauth-example",
  new Date(),
  "test@example.org",
);
const messages = JSON.parse(
  (await (await call("list_messages")).json()).result.content[0].text,
);
assert.match(
  await (await call("read_message", { id: messages[0].id })).text(),
  /482916/,
);
const write = await call("create_inbox");
assert.match(await write.text(), /error|not found/i);
const grants = await (await fetch(base + "/v1/keys", { headers })).json();
assert.equal(grants.length, 1);
const revoke = await fetch(base + "/v1/keys/" + grants[0].id, {
  method: "DELETE",
  headers,
});
assert.ok(revoke.ok);
assert.equal((await call("list_inboxes")).status, 403);
console.log(
  "PASS signup via magic link with mock SES, revocation, OAuth registration, PKCE, consent, scoped MCP",
);
// Exercise real MCP discovery, public loopback client registration and authorization.
const { auth: connect } =
  await import("@modelcontextprotocol/sdk/client/auth.js");
let clientInfo: any,
  tokens: any,
  authURL: URL | undefined,
  proof = "";
const provider = {
  redirectUrl: redirect_uri,
  clientMetadata: {
    client_name: "Test desktop",
    redirect_uris: [redirect_uri],
    token_endpoint_auth_method: "none",
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    scope: "mail offline_access",
  },
  clientInformation: () => clientInfo,
  saveClientInformation: (v: any) => {
    clientInfo = v;
  },
  tokens: () => tokens,
  saveTokens: (v: any) => {
    tokens = v;
  },
  codeVerifier: () => proof,
  saveCodeVerifier: (v: string) => {
    proof = v;
  },
  redirectToAuthorization: (v: URL) => {
    authURL = v;
  },
  state: () => "client-test",
};
const settings = {
  serverUrl: resource,
  resourceMetadataUrl: new URL(
    base + "/.well-known/oauth-protected-resource/mcp",
  ),
  scope: "mail offline_access",
};
assert.equal(await connect(provider, settings), "REDIRECT");
const authPage = await fetch(authURL!, {
  redirect: "manual",
  headers: { cookie, accept: "text/html" },
});
const page = new URL(authPage.headers.get("location")!, base);
assert.equal(
  page.pathname,
  "/connect/consent",
  page.searchParams.get("error_description") || "consent",
);
const decision = await (
  await fetch(
    base + "/connect/approve",
    post(
      { accept: true, query: page.search.slice(1), inbox: other.id },
      headers,
    ),
  )
).json();
const authCode = new URL(decision.url).searchParams.get("code")!;
assert.equal(
  await connect(provider, { ...settings, authorizationCode: authCode }),
  "AUTHORIZED",
);
credentials.access_token = tokens.access_token;
assert.match(await (await call("list_inboxes")).text(), /another-agent/);
console.log(
  "PASS official MCP client discovery, loopback registration and inbox selection",
);
const homepage = await (await fetch(base)).text();
const map = await (await fetch(base + "/sitemap.xml")).text();
for (const path of [
  "terms",
  "privacy",
  "acceptable-use",
  "refund",
  "security",
  "contact",
]) {
  assert.ok(homepage.includes('href="/' + path + '"'));
  assert.ok(map.includes(base + "/" + path));
  assert.equal((await fetch(base + "/" + path)).status, 200);
}
const manage = (body: any, h: any = headers) =>
  fetch(base + "/v1/account/manage", post(body, h));
assert.equal(
  (
    await manage(
      { action: "export" },
      { origin: base, authorization: "Bearer " + tokens.access_token },
    )
  ).status,
  401,
);
assert.equal(
  (
    await manage(
      { action: "export" },
      { cookie, origin: "https://example.org" },
    )
  ).status,
  403,
);
const exported = await manage({ action: "export" });
assert.equal(exported.status, 200);
const lines = (await exported.text())
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
assert.equal(lines[0].email, "agent@example.test");
assert.ok(lines.some((row) => row.body?.includes("482916")));
assert.equal((await manage({ action: "delete" })).status, 400);
await pool.query(
  "update workspace set pro_until=now()+interval '1 day' where owner=(select owner from inbox where id=$1)",
  [other.id],
);
assert.equal(
  (await manage({ action: "delete", confirm: "DELETE" })).status,
  409,
);
await pool.query(
  "update workspace set pro_until=null where owner=(select owner from inbox where id=$1)",
  [other.id],
);
assert.equal(
  (await manage({ action: "delete", confirm: "DELETE" })).status,
  200,
);
assert.equal((await fetch(base + "/v1/account", { headers })).status, 401);
assert.ok([401, 403].includes((await call("list_inboxes")).status));
assert.equal(
  (await pool.query("select 1 from inbox where id=$1", [other.id])).rowCount,
  0,
);
assert.equal(
  (
    await pool.query("select 1 from retired_address where digest=$1", [
      createHash("sha256").update(other.address).digest("hex"),
    ])
  ).rowCount,
  1,
);
console.log(
  "PASS public policies, export, billing guard, deletion, revoked session and address reservation",
);
await pool.end();
