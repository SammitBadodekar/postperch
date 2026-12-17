import assert from "node:assert/strict";
import { browserSignal, report, track } from "../src/telemetry";
import { origin } from "../src/config";

const requests: { url: string; body: string }[] = [];
process.env.SENTRY_DSN = "https://public@o1.ingest.us.sentry.io/123";
process.env.POSTHOG_PROJECT_TOKEN = "test";
globalThis.fetch = async (url, init) => {
  requests.push({ url: String(url), body: String(init?.body) });
  return new Response(null, { status: 200 });
};
const signal = (body: string, from = origin) =>
  browserSignal(
    new Request(origin + "/signals?secret=example", {
      method: "POST",
      body,
      headers: {
        "Content-Type": "text/plain;charset=UTF-8",
        origin: from,
        cookie: "private=example",
      },
    }),
  );
assert.equal(
  (await signal("landing_viewed", "https://example.net")).status,
  403,
);
assert.equal((await signal("login@example.net")).status, 400);
assert.equal((await signal("signup_completed")).status, 400);
assert.equal(requests.length, 0);
assert.equal((await signal("setup_prompt_copied")).status, 204);
await track("mcp_connected");
const events = requests.map((r) => JSON.parse(r.body));
assert.equal(events[0].properties.$process_person_profile, false);
assert.notEqual(events[0].distinct_id, events[1].distinct_id);
const error = new TypeError("login@example.net verification 459867");
error.stack += "\n at read (/app/src/mail.ts:22:4)";
assert.equal(await report("mail_api", error), true);
assert.equal(await report("mail_api", error), undefined);
assert.equal((await signal("browser_dashboard:411")).status, 204);
assert.equal(requests.length, 4);
assert.match(requests[2].body, /src\/mail.ts/);
assert.match(requests[3].body, /dashboard.html/);
assert.doesNotMatch(
  JSON.stringify(requests),
  /example|private=|459867|secret=/,
);
globalThis.fetch = async () => {
  throw Error("offline");
};
assert.equal(await track("inbox_created"), false);
assert.equal(await report("billing", error), false);
console.log(
  "PASS telemetry allowlist, payload minimization, rate limiting and offline handling",
);
