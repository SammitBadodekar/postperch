import { track, report, browserSignal } from "./telemetry";
import { policy, sitemap } from "./policies";
import { manageAccount } from "./account";
import { origin, mailDomain } from "./config";
import {
  authRequest,
  validFlow,
  approve,
  agentGuide,
  metadata,
  oauthMcp,
} from "./connect";
import { home as template, setupPrompt } from "./home";
import { auth, pool } from "./auth";
import { Elysia } from "elysia";
import { drizzle } from "drizzle-orm/node-postgres";
import { ZodError } from "zod";
import { identify, mail } from "./mail";
import { Problem, fail } from "./store";
import { listen, events } from "./events";
import { billingEvent, checkout } from "./billing";
import { mcp } from "./mcp";

const home = template
  .replaceAll("mail.postperch.xyz", mailDomain)
  .replaceAll("https://postperch.xyz", origin);
const db = drizzle(pool);
const dashboard = (
  await Bun.file(new URL("./dashboard.html", import.meta.url)).text()
)
  .replaceAll("mail.postperch.xyz", mailDomain)
  .replace("__SETUP__", setupPrompt.replace("https://postperch.xyz", origin));
const assets = new Map([
  ["signals.js", "./signals.js"],
  ["stamp.svg", "./postbot.svg"],
  ["postbot.svg", "./postbot.svg"],
  ["favicon.svg", "./favicon.svg"],
  ["postperch.png", "./postperch.png"],
  ["mailbox.svg", "./mailbox.svg"],
  ["terminal.css", "./terminal.css"],
  [
    "inter.woff2",
    "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  ],
  [
    "mono.woff2",
    "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
  ],
  [
    "bold.woff2",
    "../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2",
  ],
]);
async function route(request: Request) {
  const u = new URL(request.url),
    p = u.pathname;
  try {
    if (p === "/billing/event" && request.method === "POST")
      return Response.json(await billingEvent(request));
    if (p === "/connect/approve") return await approve(request);
    if (
      p === "/mcp" &&
      !/^Bearer pp_/.test(request.headers.get("authorization") || "")
    )
      return await oauthMcp(request);
    const a = await identify(request);
    if (p === "/v1/account/manage") return await manageAccount(a, request);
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
    if (request.method === "POST" && path === "inboxes")
      void track("inbox_created");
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
    void report(
      p.startsWith("/billing/") || p === "/v1/billing"
        ? "billing"
        : p === "/mcp" || p.startsWith("/connect/")
          ? "mcp"
          : "mail_api",
      e,
    );
    console.error("Request failed", e.name, e.code);
    return Response.json({ error: "Service unavailable" }, { status: 503 });
  }
}
new Elysia({ serve: { idleTimeout: 150, maxRequestBodySize: 1024 * 1024 } })
  .onError(({ code, error }) => {
    if (code === "INTERNAL_SERVER_ERROR" || code === "UNKNOWN")
      void report("http", error);
  })
  .post("/signals", ({ request }) => browserSignal(request), { parse: "none" })
  .get("/assets/:file", ({ params }) => {
    const path = assets.get(params.file);
    return path
      ? new Response(Bun.file(new URL(path, import.meta.url)), {
          headers: { "Cache-Control": "public, max-age=3600" },
        })
      : new Response(null, { status: 404 });
  })
  .get("/.well-known/oauth-authorization-server/api/auth", ({ request }) =>
    metadata(request),
  )
  .get("/.well-known/oauth-authorization-server", ({ request }) =>
    metadata(request),
  )
  .get("/.well-known/oauth-protected-resource/mcp", ({ request }) =>
    auth.handler(request),
  )
  .get("/.well-known/oauth-protected-resource", ({ request }) =>
    auth.handler(request),
  )
  .get(
    "/robots.txt",
    () =>
      "User-agent: *\nAllow: /\nDisallow: /app\nDisallow: /connect/\nDisallow: /api/\nDisallow: /v1/\nSitemap: " +
      origin +
      "/sitemap.xml\n",
  )
  .get(
    "/sitemap.xml",
    () =>
      new Response(sitemap, { headers: { "Content-Type": "application/xml" } }),
  )
  .get("/tos", () => Response.redirect(origin + "/terms", 301))
  .get("/:page", ({ params }) => policy(params.page))
  .get("/llms.txt", () => agentGuide)
  .get("/llm.txt", () => agentGuide)
  .get("/.well-known/mcp.json", () => ({
    mcpServers: { postperch: { type: "http", url: origin + "/mcp" } },
  }))
  .get("/connect/:step", async ({ request }) =>
    !(await validFlow(request))
      ? new Response(
          "This request is invalid or expired. Reconnect from your assistant.",
          { status: 400 },
        )
      : new Response(home, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "frame-ancestors 'none'",
          },
        }),
  )
  .post("/connect/approve", ({ request }) => route(request), { parse: "none" })
  .get("/app", async ({ request }) =>
    !(await auth.api.getSession({ headers: request.headers }))
      ? Response.redirect(origin + "/")
      : new Response(dashboard, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Referrer-Policy": "no-referrer",
            Vary: "Accept",
            "Content-Security-Policy": "frame-ancestors 'none'",
          },
        }),
  )
  .get("/", ({ request }) =>
    request.headers.get("accept")?.split(",")[0].startsWith("text/markdown")
      ? new Response(agentGuide, {
          headers: {
            "Content-Type": "text/markdown; charset=utf-8",
            Vary: "Accept",
          },
        })
      : new Response(home, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Referrer-Policy": "no-referrer",
            Vary: "Accept",
            "Content-Security-Policy": "frame-ancestors 'none'",
          },
        }),
  )
  .all("/api/auth/*", ({ request }) => authRequest(request), { parse: "none" })
  .get("/health", async ({ status }) => {
    try {
      await db.execute("select 1");
      return { status: "ok" };
    } catch (e) {
      void report("health", e);
      return status(503, { status: "database unavailable" });
    }
  })
  .all("/v1/*", ({ request }) => route(request), { parse: "none" })
  .post("/mcp", ({ request }) => route(request), { parse: "none" })
  .post("/billing/event", ({ request }) => route(request), { parse: "none" })
  .listen(Number(process.env.PORT || 3000));
void listen();
