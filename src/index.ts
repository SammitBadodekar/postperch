import { home } from "./home";
import { auth, pool } from "./auth";
import { drizzle } from "drizzle-orm/node-postgres";
import { Elysia } from "elysia";

const db = drizzle(pool);

new Elysia()
  .get("/", () => new Response(home, {headers: {"Content-Type":"text/html; charset=utf-8","Referrer-Policy":"no-referrer"}}))
  .all("/api/auth/*", ({ request }) => auth.handler(request))
  .get("/health", async ({ status }) => {
    try {
      await db.execute("select 1");
      return { status: "ok" };
    } catch {
      return status(503, { status: "database unavailable" });
    }
  })
  .listen(3000);
