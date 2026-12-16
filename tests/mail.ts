import { destination, dispatch } from "../src/hooks";
import { createHmac } from "node:crypto";
import { strict as assert } from "node:assert";
import { pool } from "../src/auth";
import { secret, hash } from "../src/store";
import { ingest } from "../src/worker";
import { Webhook } from "standardwebhooks";
if (process.env.DATABASE_URL !== "postgres://pp@127.0.0.1:55472/postgres")
  throw Error("Disposable database only");
const root = "http://127.0.0.1:39172";
const run = secret().slice(0, 10),
  owner = "a" + run,
  other = "b" + run;
async function key(id: string, box?: string) {
  const token = "pp_" + secret();
  await pool.query(
    "insert into api_key(owner,label,digest,inbox_id) values($1,$2,$3,$4)",
    [id, "test", hash(token), box],
  );
  return token;
}
async function api(token: string, path: string, body?: any, status = 200) {
  const r = await fetch(root + "/v1/" + path, {
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    method: body ? "POST" : "GET",
    body: body ? JSON.stringify(body) : undefined,
  });
  assert.equal(r.status, status, path + " status " + r.status);
  if (path.startsWith("attachments/") && status === 200) return r.text();
  return r.json();
}
try {
  for (const id of [owner, other]) {
    await pool.query(
      'insert into "user"(id,name,email,"emailVerified") values($1,$1,$2,true)',
      [id, id + "@example.invalid"],
    );
    await pool.query("insert into workspace(owner) values($1)", [id]);
  }
  const a = await key(owner),
    b = await key(other);
  await api("bad", "inboxes", null, 401);
  const box = await api(a, "inboxes", { name: owner });
  await api(b, "inboxes", { name: owner }, 409);
  const second = await api(a, "inboxes", { name: owner + "2" });
  await api(a, "inboxes", { name: owner + "3" });
  await api(a, "inboxes", { name: owner + "4" }, 409);
  const limited = await key(owner, second.id);
  await api(limited, "inboxes", { name: "bypass" }, 403);
  await api(
    a,
    "send",
    {
      inbox_id: box.id,
      to: "success@simulator.amazonses.com",
      subject: "test",
      body: "test",
    },
    403,
  );
  await api(a, "keys", null, 403);
  for (const cmd of [
    ["bun", "bin/postperch.ts", "inboxes"],
    [
      "python3",
      "-B",
      "-c",
      'from sdk.postperch import PostPerch; import os; print(PostPerch(os.environ["POSTPERCH_API_KEY"],os.environ["POSTPERCH_URL"]).inboxes())',
    ],
  ]) {
    const child = Bun.spawn(cmd, {
      env: { ...process.env, POSTPERCH_API_KEY: a, POSTPERCH_URL: root },
      stdout: "pipe",
    });
    assert.ok((await new Response(child.stdout).text()).includes(box.address));
    assert.equal(await child.exited, 0);
  }
  console.log("PASS CLI, TypeScript and Python");
  const raw = Buffer.from(
    [
      "From: Sender <sender@example.com>",
      "To: " + second.address,
      "Subject: Invoice",
      "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="test"',
      "",
      "--test",
      "Content-Type: text/plain",
      "",
      "test body",
      "--test",
      "Content-Type: application/pdf",
      'Content-Disposition: attachment; filename="invoice.pdf"',
      "Content-Transfer-Encoding: base64",
      "",
      "JVBERi0xLjQ=",
      "--test--",
      "",
    ].join("\r\n"),
  );
  const pending = api(a, "wait?seconds=8");
  await Bun.sleep(250);
  const deliver = () =>
    ingest(raw, [box.address], run, new Date(), "sender@example.com");
  await Promise.all([deliver(), deliver()]);
  const [event] = await pending;
  const messages = await api(a, "messages");
  assert.equal(messages.length, 1);
  assert.equal(event.message_id, messages[0].id);
  const m = await api(a, "messages/" + event.message_id);
  assert.equal(m.inbox_id, box.id);
  assert.equal(m.attachments.length, 1);
  const file = "attachments/" + m.attachments[0].id;
  assert.equal(await api(a, file), "%PDF-1.4");
  for (const token of [b, limited]) {
    assert.deepEqual(await api(token, "messages"), []);
    await api(token, file, null, 404);
    await api(token, "messages/" + m.id, null, 404);
    assert.deepEqual(await api(token, "wait?seconds=0"), []);
  }
  assert.deepEqual(await api(a, "wait?seconds=0&after=" + event.id), []);
  const sse = await fetch(root + "/v1/events?seconds=1", {
    headers: { authorization: "Bearer " + a },
  });
  assert.match(await sse.text(), /message.received/);
  const result = await fetch(root + "/mcp", {
    method: "POST",
    headers: {
      authorization: "Bearer " + a,
      accept: "application/json, text/event-stream",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "list_inboxes", arguments: {} },
    }),
  });
  assert.match(await result.text(), new RegExp(box.address));
  console.log(
    "PASS routing, auth, quotas, deduplication, files, tenant isolation, cursors, SSE, MCP",
  );
  const w = new Webhook(process.env.DODO_SECRET!);
  const payload = JSON.stringify({
    type: "subscription.active",
    timestamp: new Date().toISOString(),
    data: {
      status: "active",
      next_billing_date: new Date(Date.now() + 86400000),
      product_id: "example",
      subscription_id: run,
      customer: { customer_id: owner },
      metadata: { postperch: owner },
    },
  });
  const now = new Date(),
    signature = w.sign(run, now, payload);
  for (const sig of ["invalid", signature, signature]) {
    const res = await fetch(root + "/billing/event", {
      method: "POST",
      body: payload,
      headers: {
        "webhook-id": run,
        "webhook-timestamp": String(Math.floor(+now / 1000)),
        "webhook-signature": sig,
      },
    });
    assert.equal(res.status, sig === signature ? 200 : 401);
  }
  assert.equal((await api(a, "account")).plan, "Pro");
  assert.equal((await api(b, "account")).plan, "Free");
  console.log("PASS webhook validation, replay, plan isolation");
  await assert.rejects(destination("https://127.0.0.1/test"));
  const hookSecret = secret();
  await pool.query(
    "insert into hook(owner,url,secret) values($1,'https://example.com/hook',$2)",
    [owner, hookSecret],
  );
  await ingest(
    raw,
    [box.address],
    run + "-hook",
    new Date(),
    "sender@example.com",
  );
  let calls = 0;
  await dispatch(async () => {
    calls++;
    throw Error("unavailable");
  });
  assert.equal(calls, 1);
  const {
    rows: [retry],
  } = await pool.query("select attempts,due>now() pending from delivery");
  assert.equal(retry.attempts, 1);
  assert.ok(retry.pending);
  await pool.query("update delivery set due=now()");
  let valid = false;
  await dispatch(async (_, body, ts, sig) => {
    valid =
      JSON.parse(body).kind === "message.received" &&
      createHmac("sha256", hookSecret)
        .update(ts + "." + body)
        .digest("hex") === sig;
  });
  assert.ok(valid);
  assert.equal((await pool.query("select 1 from delivery")).rowCount, 0);
  console.log(
    "PASS webhook signature, retry, acknowledgement and private IP rejection",
  );
} finally {
  await pool.query('delete from "user" where id=any($1)', [[owner, other]]);
  await pool.end();
}
