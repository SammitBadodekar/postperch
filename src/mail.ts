import { region, origin as siteOrigin, identityArn } from "./config";
import { domains, defaultDomain } from "./domains";
import { pool, auth } from "./auth";
import {
  transaction,
  record,
  usage,
  fail,
  hash,
  secret,
  type Actor,
} from "./store";
import { destination } from "./hooks";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { z } from "zod";

export async function identify(request: Request): Promise<Actor> {
  const bearer = request.headers.get("authorization");
  const origin = request.headers.get("origin");
  if (origin && origin !== siteOrigin) fail(403, "Origin rejected");
  if (bearer) {
    const token = bearer.match(/^Bearer (pp_[a-f0-9]{64})$/)?.[1];
    if (!token) fail(401, "Invalid key");
    const {
      rows: [key],
    } = await pool.query("select owner,inbox_id from api_key where digest=$1", [
      hash(token),
    ]);
    if (!key) fail(401, "Invalid key");
    return { owner: key.owner, scope: key.inbox_id, session: false };
  }
  if (request.method !== "GET" && !origin) fail(403, "Origin required");
  const s = await auth.api.getSession({ headers: request.headers });
  if (!s) fail(401, "Sign in or provide a bearer key");
  const owner = s.user.id;
  const selfHost = process.env.SELF_HOST_OWNER;
  if (
    selfHost &&
    (!s.user.emailVerified ||
      s.user.email.toLowerCase() !== selfHost.toLowerCase())
  )
    fail(403, "Private instance");
  await pool.query(
    selfHost
      ? "insert into workspace(owner,pro_until) values($1,'infinity') on conflict do nothing"
      : "insert into workspace(owner) values($1) on conflict do nothing",
    [owner],
  );
  return { owner, scope: null, session: true };
}
const ses = new SESv2Client({ region, maxAttempts: 1 });
const email = z.string().email().max(254);
const fields = "id,inbox_id,direction,sender,recipient,subject,created,size";
export function uuid(v: unknown) {
  return z.string().uuid().parse(v);
}
export async function mail(
  a: Actor,
  method: string,
  path: string,
  b: any = {},
): Promise<any> {
  const { owner, scope, session } = a;
  const [resource, id, action, extra] = path.split("/");
  if (extra !== undefined) fail(404, "Unknown path");
  const get = method === "GET",
    post = method === "POST",
    del = method === "DELETE";
  const query = async (sql: string, args: any[] = []) =>
    (await pool.query(sql, [owner, ...args])).rows;
  if (resource === "domains" && session && !id)
    return domains(owner, method, b);
  if (resource === "inboxes") {
    if (!id && get)
      return query(
        "select id,address,created from inbox where owner=$1 and retired is null and ($2::uuid is null or id=$2) order by created",
        [scope],
      );
    if (!id && post) {
      if (scope) fail(403, "Workspace key required");
      const name = z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9][a-z0-9_-]{1,61}[a-z0-9]$/)
        .parse(b.name);
      if (
        [
          "abuse",
          "admin",
          "support",
          "postmaster",
          "security",
          "login",
          "dmarc",
          "noreply",
          "billing",
          "hostmaster",
        ].includes(name)
      )
        fail(400, "Reserved address");
      return transaction(owner, async (db, pro) => {
        const domain = b.domain || defaultDomain;
        if (
          domain !== defaultDomain &&
          (!pro ||
            !(
              await db.query(
                "select 1 from domain_claim where owner=$1 and domain=$2 and enabled and verified_at>now()-interval '48 hours'",
                [owner, domain],
              )
            ).rowCount)
        )
          fail(403, "Domain awaiting activation");
        const n = await db.query(
          "select id from inbox where owner=$1 and retired is null",
          [owner],
        );
        if (n.rows.length >= (pro ? 25 : 3)) fail(409, "Inbox limit reached");
        if (
          (
            await db.query("select 1 from retired_address where digest=$1", [
              hash(name + "@" + domain),
            ])
          ).rowCount
        )
          fail(409, "Address unavailable");
        const recent = await db.query(
          "select count(*)::int n from inbox_creation where owner=$1 and created>now()-interval '1 day'",
          [owner],
        );
        if (recent.rows[0].n >= (pro ? 50 : 10))
          fail(429, "Daily inbox creation limit reached");
        await db.query("insert into inbox_creation(owner) values($1)", [owner]);
        return (
          await db.query(
            "insert into inbox(owner,address) values($1,$2) returning id,address,created",
            [owner, name + "@" + domain],
          )
        ).rows[0];
      });
    }
    if (id && del && session && !action)
      return transaction(owner, async (db) => {
        const removed = await db.query(
          "update inbox set retired=now() where owner=$1 and id=$2 and retired is null returning id",
          [owner, uuid(id)],
        );
        if (!removed.rowCount) fail(404, "Unknown inbox");
        await db.query("delete from api_key where inbox_id=$1", [id]);
        await db.query("delete from message where inbox_id=$1", [id]);
        return { ok: true };
      });
  }
  if (resource === "account" && !id && get && !scope)
    return transaction(owner, async (db, pro) => ({
      plan: pro ? "Pro" : "Free",
      selfHosted: !!process.env.SELF_HOST_OWNER,
      ...(await usage(db, owner)),
      suspended: (
        await db.query("select suspended from workspace where owner=$1", [
          owner,
        ])
      ).rows[0].suspended,
    }));
  if (resource === "keys" || resource === "hooks") {
    if (!session) fail(403, "Dashboard session required");
    if (action) fail(404, "Unknown path");
    const keys = resource === "keys";
    if (get && !id)
      return query(
        keys
          ? "select id,label,created,inbox_id from api_key where owner=$1"
          : "select id,url from hook where owner=$1",
      );
    if (del && id) {
      await query(
        "delete from " +
          (keys ? "api_key" : "hook") +
          " where owner=$1 and id=$2",
        [uuid(id)],
      );
      return { ok: true };
    }
    if (post && !id) {
      const token = (keys ? "pp_" : "wh_") + secret();
      if (!keys) await destination(b.url);
      return transaction(owner, async (db, pro) => {
        if (!keys && !pro) fail(403, "Pro required");
        const table = keys ? "api_key" : "hook";
        if (
          (
            await db.query("select id from " + table + " where owner=$1", [
              owner,
            ])
          ).rows.length >= (keys ? 30 : 5)
        )
          fail(409, "Limit reached");
        if (keys) {
          const box = b.inbox_id ? uuid(b.inbox_id) : null;
          if (
            box &&
            !(
              await db.query(
                "select 1 from inbox where id=$1 and owner=$2 and retired is null",
                [box, owner],
              )
            ).rowCount
          )
            fail(404, "Unknown inbox");
          await db.query(
            "insert into api_key(owner,label,digest,inbox_id) values($1,$2,$3,$4)",
            [owner, z.string().min(1).max(80).parse(b.label), hash(token), box],
          );
        } else
          await db.query(
            "insert into hook(owner,url,secret) values($1,$2,$3)",
            [owner, b.url, token],
          );
        return { secret: token };
      });
    }
  }
  if (resource === "messages" && get) {
    if (!id) {
      const box = b.inbox_id ? uuid(b.inbox_id) : scope;
      if (scope && scope !== box) fail(403, "Out of scope");
      return query(
        "select " +
          fields +
          " from message where owner=$1 and ($2::uuid is null or inbox_id=$2) order by created desc,id limit 50 offset $3",
        [
          box,
          z.coerce
            .number()
            .int()
            .min(0)
            .max(100000)
            .parse(b.offset ?? 0),
        ],
      );
    }
    const [m] = await query(
      "select " +
        fields +
        ",body,headers from message where owner=$1 and id=$2 and ($3::uuid is null or inbox_id=$3)",
      [uuid(id), scope],
    );
    if (!m) fail(404, "Unknown message");
    m.attachments = (
      await pool.query(
        "select id,filename,mime,octet_length(data) size from attachment where message_id=$1",
        [id],
      )
    ).rows;
    return m;
  }
  if (resource === "attachments" && id && get) {
    const [f] = await query(
      "select data,filename from attachment a join message m on a.message_id=m.id where m.owner=$1 and a.id=$2 and ($3::uuid is null or m.inbox_id=$3)",
      [uuid(id), scope],
    );
    if (!f) fail(404, "Unknown attachment");
    return new Response(f.data, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition":
          "attachment; filename*=UTF-8''" + encodeURIComponent(f.filename),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private,no-store",
      },
    });
  }
  if (
    post &&
    ((resource === "send" && !id) ||
      (resource === "messages" && id && action === "reply"))
  ) {
    const original = id ? await mail(a, "GET", "messages/" + uuid(id)) : null;
    const box = original?.inbox_id ?? uuid(b.inbox_id);
    if (scope && box !== scope) fail(403, "Out of scope");
    const to = email.parse(
      original
        ? original.direction === "sent"
          ? original.recipient
          : original.sender
        : b.to,
    );
    const subject = z
      .string()
      .max(250)
      .regex(/^[^\r\n\0]*$/)
      .parse(
        original ? "Re: " + original.subject.replace(/^Re: /i, "") : b.subject,
      );
    const body = z
      .string()
      .min(1)
      .max(50000)
      .regex(/^[^\0]*$/)
      .parse(b.body);
    const size = Buffer.byteLength(body) + Buffer.byteLength(subject);
    return transaction(owner, async (db, pro) => {
      if (!pro) fail(403, "Pro required");
      const {
        rows: [sender],
      } = await db.query(
        "select address from inbox join workspace using(owner) where owner=$1 and id=$2 and retired is null and not suspended",
        [owner, box],
      );
      if (!sender) fail(403, "Sending unavailable");
      if (!sender.address.endsWith("@" + defaultDomain))
        fail(403, "Custom domains are receive-only");
      const u = await usage(db, owner);
      if (u.today >= 20 || u.sent >= 100 || u.storage + size > 250e6)
        fail(429, "Sending limit reached");
      const ref = original?.headers.messageId;
      const result = await ses.send(
        new SendEmailCommand({
          FromEmailAddress: sender.address,
          FromEmailAddressIdentityArn: identityArn,
          Destination: { ToAddresses: [to] },
          Content: {
            Simple: {
              Subject: { Data: subject },
              Body: { Text: { Data: body } },
              Headers:
                ref && /^<[^<>\s]{1,240}>$/.test(ref)
                  ? [
                      { Name: "In-Reply-To", Value: ref },
                      { Name: "References", Value: ref },
                    ]
                  : undefined,
            },
          },
        }),
        { abortSignal: AbortSignal.timeout(10000) },
      );
      return {
        id: await record(db, owner, box, {
          provider: result.MessageId!,
          direction: "sent",
          sender: sender.address,
          recipient: to,
          subject,
          body,
          size,
          headers: { inReplyTo: ref },
        }),
      };
    });
  }
  fail(404, "Unknown route");
}
