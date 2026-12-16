// Run inside the worker with bun - from /app. Uses temporary inboxes and the AWS bounce simulator.
import { pool } from "./src/auth.ts";
import { secret, hash } from "./src/store.ts";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import assert from "node:assert/strict";
const id = "smoke-" + secret().slice(0, 18),
  key = "pp_" + secret(),
  base = "https://postperch.xyz";
async function api(path, data) {
  const r = await fetch(base + "/v1/" + path, {
    headers: {
      authorization: "Bearer " + key,
      "content-type": "application/json",
    },
    method: data ? "POST" : "GET",
    body: data && JSON.stringify(data),
  });
  if (!r.ok) throw Error(path + " " + r.status);
  return path.startsWith("attachments/")
    ? Buffer.from(await r.arrayBuffer())
    : await r.json();
}
function invoice() {
  const text = "BT /F1 18 Tf 36 700 Td (Test invoice 124 - USD 3.00) Tj ET";
  const parts = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let s = "%PDF-1.4\n",
    xref = "xref\n0 6\n0000000000 65535 f \n";
  parts.forEach((p, i) => {
    xref += String(s.length).padStart(10, "0") + " 00000 n \n";
    s += i + 1 + " 0 obj\n" + p + "\nendobj\n";
  });
  return Buffer.from(
    s +
      xref +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      s.length +
      "\n%%EOF\n",
  );
}
try {
  await pool.query(
    'insert into "user"(id,name,email,"emailVerified") values($1,$1,$2,true)',
    [id, id + "@example.invalid"],
  );
  await pool.query(
    "insert into workspace(owner,pro_until) values($1,now()+interval '10 minutes')",
    [id],
  );
  await pool.query(
    "insert into api_key(owner,label,digest) values($1,'smoke',$2)",
    [id, hash(key)],
  );
  const target = await api("inboxes", { name: id }),
    sender = await api("inboxes", { name: id + "-from" });
  console.log("Created two temporary inboxes via HTTPS");
  const pdf = invoice();
  await new SESv2Client({ region: "ap-south-1" }).send(
    new SendEmailCommand({
      FromEmailAddress: sender.address,
      FromEmailAddressIdentityArn:
        "arn:aws:ses:ap-south-1:801632321859:identity/postperch.xyz",
      Destination: { ToAddresses: [target.address] },
      Content: {
        Simple: {
          Subject: { Data: "Invoice 124" },
          Body: { Text: { Data: "See attached test invoice." } },
          Attachments: [
            {
              FileName: "invoice.pdf",
              ContentType: "application/pdf",
              RawContent: pdf,
              ContentTransferEncoding: "BASE64",
            },
          ],
        },
      },
    }),
  );
  console.log("SES accepted PDF");
  let cursor = "0";
  async function incoming(box) {
    const end = Date.now() + 150000;
    while (Date.now() < end) {
      const events = await api("wait?after=" + cursor + "&seconds=15");
      for (const e of events) {
        cursor = e.id;
        if (e.kind === "message.received" && e.inbox_id === box.id)
          return await api("messages/" + e.message_id);
      }
    }
    throw Error("No delivery");
  }
  const invoiceMail = await incoming(target);
  assert.equal(invoiceMail.subject, "Invoice 124");
  assert.deepEqual(
    await api("attachments/" + invoiceMail.attachments[0].id),
    pdf,
  );
  console.log("PASS SES inbound, queue, worker, wait, PDF byte comparison");
  await api("messages/" + invoiceMail.id + "/reply", { body: "Test receipt" });
  assert.match((await incoming(sender)).body, /Test receipt/);
  console.log("PASS reply loop");
  const sent = await api("send", {
    inbox_id: sender.id,
    to: "bounce@simulator.amazonses.com",
    subject: "PostPerch feedback test",
    body: "SES bounce simulator",
  });
  for (let i = 0; i < 20; i++) {
    if ((await api("account")).suspended) break;
    await Bun.sleep(1000);
  }
  console.log(
    "SES feedback",
    (await api("messages/" + sent.id)).headers.status,
    "suspended",
    (await api("account")).suspended,
  );
  const result = await fetch(base + "/api/auth/sign-in/magic-link", {
    method: "POST",
    headers: { origin: base, "content-type": "application/json" },
    body: JSON.stringify({ email: target.address, callbackURL: "/" }),
  });
  assert.equal(result.status, 200);
  const magic = await incoming(target);
  const url = new URL(
    magic.body.match(
      /https:\/\/postperch\.xyz\/api\/auth\/magic-link\/verify\?\S+/,
    )[0],
  );
  const sign = await fetch(url, { redirect: "manual" });
  assert.ok(sign.headers.get("set-cookie")?.includes("session_token"));
  console.log("PASS magic-link delivery and session creation");
  const cookie = sign.headers
    .getSetCookie()
    .map((c) => c.split(";")[0])
    .join("; ");
  const xhr = async (path, method, body) => {
    const r = await fetch(base + "/v1/" + path, {
      method,
      headers: { cookie, origin: base, "content-type": "application/json" },
      body: body && JSON.stringify(body),
    });
    assert.equal(r.status, 200, path);
    return r.json();
  };
  const { secret: created } = await xhr("keys", "POST", {
    label: "Disposable dashboard key",
  });
  const [row] = await xhr("keys", "GET");
  assert.ok(created.startsWith("pp_"));
  await xhr("keys/" + row.id, "DELETE");
  const denied = await fetch(base + "/v1/inboxes", {
    headers: { authorization: "Bearer " + created },
  });
  assert.equal(denied.status, 401);
  console.log("PASS dashboard key creation and revocation");
  assert.ok((await api("account")).suspended, "Bounce not processed");
} catch (e) {
  console.error(e.name, e.message?.split("?")[0].slice(0, 200));
  process.exitCode = 1;
} finally {
  await pool.query('delete from "user" where id=$1 or email=$2', [
    id,
    id + "@mail.postperch.xyz",
  ]);
  await pool.end();
}
