import { origin, mailDomain } from "./config";
import { home } from "./home";
import { auth, pool } from "./auth";
import { Elysia } from "elysia";
import { drizzle } from "drizzle-orm/node-postgres";
import { ZodError } from "zod";
import { identify, mail } from "./mail";
import { Problem, fail } from "./store";
import { listen, events } from "./events";
import { billingEvent, checkout } from "./billing";
import { mcp } from "./mcp";

const db = drizzle(pool);
const dashboard = (
  await Bun.file(new URL("./dashboard.html", import.meta.url)).text()
).replaceAll("mail.postperch.xyz", mailDomain);
async function route(request: Request) {
  const u = new URL(request.url),
    p = u.pathname;
  try {
    if (p === "/billing/event" && request.method === "POST")
      return Response.json(await billingEvent(request));
    const a = await identify(request);
    if (p === "/mcp") {
      if (a.session) fail(401, "Bearer key required");
      return await mcp(a, request);
    }
    const path = p.slice(4);
    if (path === "events" || path === "wait") {
      if (request.method !== "GET") fail(405, "GET required");
      const value = await events(
        a,
        request.headers.get("last-event-id") ??
          u.searchParams.get("after") ??
          "0",
        Number(u.searchParams.get("seconds") ?? 120),
        path === "events",
        request.signal,
      );
      return value instanceof Response ? value : Response.json(value);
    }
    const data =
      request.method === "POST"
        ? await request.json()
        : Object.fromEntries(u.searchParams);
    if (!data || typeof data !== "object") fail(400, "Invalid body");
    const result =
      path === "billing" && request.method === "POST" && a.session
        ? await checkout(a.owner, data.plan)
        : await mail(a, request.method, path, data);
    return result instanceof Response
      ? result
      : Response.json(result, {
          headers: { "Cache-Control": "private, no-store" },
        });
  } catch (e: any) {
    if (e instanceof Problem)
      return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof SyntaxError || e instanceof ZodError)
      return Response.json({ error: "Check request fields" }, { status: 400 });
    if (e.code === "23505")
      return Response.json({ error: "Already taken" }, { status: 409 });
    console.error("Request failed", e.name, e.code);
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }
}
new Elysia({ serve: { idleTimeout: 150, maxRequestBodySize: 1024 * 1024 } })
  .get("/app", async ({ request }) =>
    !(await auth.api.getSession({ headers: request.headers }))
      ? Response.redirect(origin + "/")
      : new Response(dashboard, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Referrer-Policy": "no-referrer",
          },
        }),
  )
  .get(
    "/",
    () =>
      new Response(home, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Referrer-Policy": "no-referrer",
        },
      }),
  )
  .all("/api/auth/*", ({ request }) => auth.handler(request), { parse: "none" })
  .get("/health", async ({ status }) => {
    try {
      await db.execute("select 1");
      return { status: "ok" };
    } catch {
      return status(503, { status: "database unavailable" });
    }
  })
  .all("/v1/*", ({ request }) => route(request), { parse: "none" })
  .post("/mcp", ({ request }) => route(request), { parse: "none" })
  .post("/billing/event", ({ request }) => route(request), { parse: "none" })
  .listen(Number(process.env.PORT || 3000));
void listen();
