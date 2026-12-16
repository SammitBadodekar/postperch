import { auth, pool } from "./auth";
import { fail, hash, transaction, type Actor } from "./store";
import { origin } from "./config";

export async function manageAccount(a: Actor, request: Request) {
  if (
    !a.session ||
    request.headers.get("origin") !== origin ||
    request.method !== "POST"
  )
    fail(403, "Dashboard session required");
  const session = await auth.api.getSession({ headers: request.headers });
  if (
    !session ||
    session.user.id !== a.owner ||
    Date.now() - session.session.createdAt.getTime() > 15 * 60 * 1000
  )
    fail(403, "Sign out and sign in again within 15 minutes to continue.");
  const { action, confirm } = await request.json();
  if (action === "delete" && confirm === "DELETE") {
    await transaction(a.owner, async (db, pro) => {
      if (pro && !process.env.SELF_HOST_OWNER)
        fail(
          409,
          "Cancel renewal in Billing and wait for your paid period to end, or contact support for immediate closure.",
        );
      const boxes = await db.query("select address from inbox where owner=$1", [
        a.owner,
      ]);
      for (const box of boxes.rows)
        await db.query(
          "insert into retired_address(digest) values($1) on conflict do nothing",
          [hash(box.address)],
        );
      await db.query('delete from "user" where id=$1', [a.owner]);
    });
    return Response.json({ ok: true });
  }
  if (action !== "export") fail(400, "Invalid action");
  const owner = a.owner;
  const boxes = await pool.query(
    "select id,address,created,retired from inbox where owner=$1",
    [owner],
  );
  const ids = await pool.query(
    "select id from message where owner=$1 order by created,id",
    [owner],
  );
  async function* lines() {
    yield (
      JSON.stringify({ email: session!.user.email, inboxes: boxes.rows }) + "\n"
    );
    for (const { id } of ids.rows) {
      const {
        rows: [m],
      } = await pool.query(
        `select m.*,coalesce((select json_agg(json_build_object('filename',filename,'mime',mime,'base64',encode(data,'base64'))) from attachment where message_id=m.id),'[]') files from message m where owner=$1 and id=$2`,
        [owner, id],
      );
      if (m) yield JSON.stringify(m) + "\n";
    }
  }
  const it = lines();
  return new Response(
    new ReadableStream({
      async pull(c) {
        const item = await it.next();
        if (item.done) c.close();
        else c.enqueue(new TextEncoder().encode(item.value));
      },
      async cancel() {
        await it.return(undefined);
      },
    }),
    {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type": "application/x-ndjson",
        "Content-Disposition": 'attachment; filename="postperch.ndjson"',
      },
    },
  );
}
