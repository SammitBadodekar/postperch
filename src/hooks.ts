import { pool } from "./auth";
import { createHmac } from "node:crypto";
import { resolve4 } from "node:dns/promises";
import { request } from "node:https";
import ip from "ipaddr.js";
import { fail } from "./store";
export async function destination(input: string) {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    fail(400, "Invalid URL");
  }
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !url.hostname.includes(".") ||
    url.hostname.endsWith(".local")
  )
    fail(400, "Use a public HTTPS endpoint");
  const addresses = await resolve4(url.hostname).catch(() => []);
  if (
    !addresses.length ||
    addresses.some((a) => ip.parse(a).range() !== "unicast")
  )
    fail(400, "Public IPv4 required");
  return { url, address: addresses[0] };
}
async function post(target: string, body: string, ts: string, sig: string) {
  const { url, address } = await destination(target);
  await new Promise<void>((ok, bad) => {
    const req = request(
      {
        hostname: address,
        servername: url.hostname,
        path: url.pathname + url.search,
        method: "POST",
        agent: false,
        headers: {
          Host: url.hostname,
          "Content-Type": "application/json",
          "X-Postperch-Timestamp": ts,
          "X-Postperch-Signature": sig,
        },
        signal: AbortSignal.timeout(5000),
      },
      (res) => {
        res.destroy();
        if (res.statusCode! >= 200 && res.statusCode! < 300) ok();
        else bad();
      },
    );
    req.on("error", bad);
    req.end(body);
  });
}
let sending = false;
export async function dispatch(send = post) {
  if (sending) return;
  sending = true;
  try {
    const jobs =
      await pool.query(`with task as (select d.hook_id,d.event_id from delivery d join hook h on h.id=d.hook_id
 join workspace w on w.owner=h.owner where due<=now() and attempts<8 and pro_until>now()
 order by due limit 5 for update of d skip locked)
 update delivery d set due=now()+interval '30 seconds'*power(2,d.attempts),attempts=d.attempts+1
 from task t,hook h,event e where d.hook_id=t.hook_id and d.event_id=t.event_id and h.id=d.hook_id and e.id=d.event_id
 returning h.url,h.secret,h.id as hook_id,e.id,e.kind,e.created,e.inbox_id,e.message_id`);
    await Promise.allSettled(
      jobs.rows.map(async ({ url: target, secret, hook_id, ...event }) => {
        const body = JSON.stringify(event),
          ts = String(Math.floor(Date.now() / 1000));
        const sig = createHmac("sha256", secret)
          .update(ts + "." + body)
          .digest("hex");
        await send(target, body, ts, sig);
        await pool.query(
          "delete from delivery where hook_id=$1 and event_id=$2",
          [hook_id, event.id],
        );
      }),
    );
  } finally {
    sending = false;
  }
}
