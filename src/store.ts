import { pool } from "./auth";
import type { PoolClient } from "pg";
import { createHash, randomBytes } from "node:crypto";
export const secret = () => randomBytes(32).toString("hex");
export const hash = (key: string) =>
  createHash("sha256").update(key).digest("hex");
export class Problem extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function fail(status: number, msg: string): never {
  throw new Problem(status, msg);
}
export type Actor = { owner: string; scope: string | null; session: boolean };
export async function transaction<T>(
  owner: string,
  fn: (db: PoolClient, pro: boolean) => Promise<T>,
) {
  const db = await pool.connect();
  try {
    await db.query("begin");
    const {
      rows: [account],
    } = await db.query(
      "select pro_until>now() as pro from workspace where owner=$1 for update",
      [owner],
    );
    if (!account) fail(403, "Unknown workspace");
    const result = await fn(db, !!account.pro);
    await db.query("commit");
    return result;
  } catch (e) {
    await db.query("rollback");
    throw e;
  } finally {
    db.release();
  }
}
export async function usage(db: PoolClient, owner: string) {
  return (
    await db.query(
      `select coalesce(sum(received),0)::int received,coalesce(sum(sent),0)::int sent,
 coalesce(sum(sent) filter(where day=current_date),0)::int today,coalesce(sum(bytes),0)::bigint::float8 inbound_bytes,
 (select coalesce(sum(size),0)::float8 from message where owner=$1) storage
 from usage where owner=$1 and day>=date_trunc('month',now())`,
      [owner],
    )
  ).rows[0];
}
export async function record(
  db: PoolClient,
  owner: string,
  box: string,
  mail: {
    provider: string;
    direction: string;
    sender: string;
    recipient: string;
    subject: string;
    body: string;
    headers: object;
    size: number;
  },
  files: { filename: string; mime: string; data: Buffer }[] = [],
) {
  const {
    rows: [m],
  } = await db.query(
    `insert into message(owner,inbox_id,provider,direction,sender,recipient,subject,body,headers,size)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict do nothing returning id`,
    [
      owner,
      box,
      mail.provider,
      mail.direction,
      mail.sender,
      mail.recipient,
      mail.subject,
      mail.body,
      mail.headers,
      mail.size,
    ],
  );
  if (!m) return;
  for (const f of files)
    await db.query(
      "insert into attachment(message_id,filename,mime,data) values($1,$2,$3,$4)",
      [m.id, f.filename, f.mime, f.data],
    );
  const inbound = mail.direction === "received";
  await db.query(
    `insert into usage(owner,received,sent,bytes) values($1,$2,$3,$4) on conflict(owner,day)
 do update set received=usage.received+excluded.received,sent=usage.sent+excluded.sent,bytes=usage.bytes+excluded.bytes`,
    [owner, +inbound, +!inbound, inbound ? mail.size : 0],
  );
  const {
    rows: [event],
  } = await db.query(
    "insert into event(owner,inbox_id,message_id,kind) values($1,$2,$3,$4) returning id",
    [owner, box, m.id, "message." + mail.direction],
  );
  await db.query(
    "insert into delivery(hook_id,event_id) select id,$2 from hook where owner=$1",
    [owner, event.id],
  );
  await db.query("select pg_notify('postperch',$1)", [owner]);
  return m.id as string;
}
