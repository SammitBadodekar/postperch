import { Client } from "pg";
import { pool } from "./auth";
import { transaction, fail, type Actor } from "./store";
import { EventEmitter } from "node:events";
const wake = new EventEmitter();
export async function listen() {
  for (;;) {
    const c = new Client({ connectionString: process.env.DATABASE_URL });
    try {
      const ended = new Promise<void>((done) => {
        c.on("error", () => done());
        c.on("end", () => done());
      });
      c.on("notification", (n) => {
        if (n.payload) wake.emit(n.payload);
      });
      await c.connect();
      await c.query("LISTEN postperch");
      await ended;
    } catch {
    } finally {
      await c.end().catch(() => {});
      await Bun.sleep(2000);
    }
  }
}
export async function events(
  a: Actor,
  after: string,
  seconds: number,
  stream: boolean,
  signal: AbortSignal,
) {
  if (
    !/^\d{1,18}$/.test(after) ||
    !Number.isInteger(seconds) ||
    seconds < 0 ||
    seconds > 120
  )
    fail(400, "Bad event cursor or timeout");
  const { owner, scope } = a;
  const lease = await transaction(owner, async (db, pro) => {
    const current = await db.query(
      "select 1 from listener where owner=$1 and expires>now()",
      [owner],
    );
    if (current.rows.length >= (pro ? 5 : 1))
      fail(429, "Too many open listeners");
    return (
      await db.query(
        "insert into listener(owner,expires) values($1,now()+interval '130 seconds') returning id",
        [owner],
      )
    ).rows[0].id;
  });
  const release = () => pool.query("delete from listener where id=$1", [lease]);
  let closed = false,
    notify = () => {};
  const stop = () => {
    closed = true;
    notify();
  };
  signal.addEventListener("abort", stop, { once: true });
  async function receive(push?: (line: string) => void) {
    const end = Date.now() + seconds * 1000;
    try {
      while (!closed) {
        const { rows } = await pool.query(
          "select id,kind,inbox_id,message_id,created from event where owner=$1 and id>$2 and ($3::uuid is null or inbox_id=$3) order by id limit 100",
          [owner, after, scope],
        );
        if (rows.length && !push) return rows;
        for (const e of rows) {
          push?.("id: " + e.id + "\ndata: " + JSON.stringify(e) + "\n\n");
          after = e.id;
        }
        if (Date.now() >= end || closed) break;
        if (rows.length === 100) continue;
        push?.(": keepalive\n\n");
        await new Promise<void>((done) => {
          notify = () => {
            clearTimeout(timer);
            wake.off(owner, notify);
            done();
          };
          const timer = setTimeout(
            notify,
            Math.min(5000, Math.max(0, end - Date.now())),
          );
          wake.once(owner, notify);
        });
      }
      return [];
    } finally {
      signal.removeEventListener("abort", stop);
      await release();
    }
  }
  if (!stream) return receive();
  return new Response(
    new ReadableStream({
      start(ctrl) {
        receive((line) => ctrl.enqueue(new TextEncoder().encode(line)))
          .then(() => {
            if (!closed) ctrl.close();
          })
          .catch((e) => ctrl.error(e));
      },
      cancel: stop,
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store",
        "X-Accel-Buffering": "no",
      },
    },
  );
}
