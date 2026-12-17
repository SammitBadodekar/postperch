import { origin } from "./config";

// Only constant event names cross the service boundary. No automatic capture,
// request objects, user identifiers, raw exceptions, cookies or URLs.
const browserEvents = [
  "landing_viewed",
  "setup_prompt_copied",
  "google_signin_started",
  "magic_link_requested",
  "dashboard_viewed",
  "consent_viewed",
  "monthly_plan_selected",
  "annual_plan_selected",
] as const;
type EventName =
  | (typeof browserEvents)[number]
  | "signup_completed"
  | "signin_completed"
  | "inbox_created"
  | "mcp_connected"
  | "mcp_denied"
  | "mcp_inboxes_listed"
  | "mcp_message_read"
  | "checkout_started"
  | "cancellation_requested"
  | "subscription_activated"
  | "subscription_renewed"
  | "subscription_cancelled"
  | "telemetry_test";
type Area =
  | "authentication"
  | "mail_api"
  | "billing"
  | "mcp"
  | "http"
  | "health"
  | "worker_ingest"
  | "worker_receive"
  | "worker_retention"
  | "worker_hooks"
  | "browser_home"
  | "browser_dashboard"
  | "browser_connect"
  | "telemetry_test";

let pending = 0;
async function deliver(url: string, body: string, type: string) {
  if (pending >= 24) return;
  pending++;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": type },
      body,
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    await res.body?.cancel();
    if (!res.ok) console.warn("Telemetry rejected", type, res.status);
    return res.ok;
  } catch {
    console.warn("Telemetry unavailable", type);
    return false;
  } finally {
    pending--;
  }
}

export function track(event: EventName) {
  const api_key = process.env.POSTHOG_PROJECT_TOKEN;
  if (!api_key) return;
  return deliver(
    "https://us.i.posthog.com/i/v0/e/",
    JSON.stringify({
      api_key,
      event,
      distinct_id: crypto.randomUUID(),
      properties: {
        $process_person_profile: false,
        $geoip_disable: true,
        environment: "production",
      },
    }),
    "application/json",
  );
}

const last = new Map<Area, number>();
export function report(area: Area, error?: unknown, line?: number) {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || Date.now() - (last.get(area) ?? 0) < 30000) return;
  last.set(area, Date.now());
  try {
    const url = new URL(dsn);
    if (
      url.protocol !== "https:" ||
      !url.hostname.endsWith(".sentry.io") ||
      !/^\/\d+$/.test(url.pathname)
    )
      return;
    const frames = [];
    if (error instanceof Error) {
      for (const row of (error.stack ?? "").split("\n").slice(1, 20)) {
        const match = row.match(/\/src\/([a-z-]+\.ts):(\d+):(\d+)\)?$/);
        if (match)
          frames.unshift({
            filename: "src/" + match[1],
            lineno: +match[2],
            colno: +match[3],
            in_app: true,
          });
      }
    }
    if (line)
      frames.push({
        filename: area === "browser_dashboard" ? "dashboard.html" : "home.html",
        lineno: line,
        in_app: true,
      });
    const event_id = crypto.randomUUID().replaceAll("-", "");
    const event = {
      event_id,
      platform: "javascript",
      level: area === "telemetry_test" ? "info" : "error",
      timestamp: Date.now() / 1000,
      environment: "production",
      tags: { area },
      exception: {
        values: [
          {
            type:
              error instanceof TypeError
                ? "TypeError"
                : error instanceof RangeError
                  ? "RangeError"
                  : "PostPerchError",
            value: "PostPerch / " + area,
            ...(frames.length ? { stacktrace: { frames } } : {}),
          },
        ],
      },
    };
    const envelope =
      [{ event_id, dsn }, { type: "event" }, event]
        .map((v) => JSON.stringify(v))
        .join("\n") + "\n";
    return deliver(
      url.origin + "/api" + url.pathname + "/envelope/",
      envelope,
      "application/x-sentry-envelope",
    );
  } catch {
    return;
  }
}

let minute = 0,
  count = 0;
export async function browserSignal(request: Request) {
  if (request.headers.get("origin") !== origin)
    return new Response(null, { status: 403 });
  if (
    !request.headers.get("content-type")?.startsWith("text/plain") ||
    Number(request.headers.get("content-length")) > 64
  )
    return new Response(null, { status: 400 });
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    minute = now;
    count = 0;
  }
  if (++count > 600) return new Response(null, { status: 429 });
  const raw = await request.text();
  const event = browserEvents.find((name) => name === raw);
  const fault =
    /^(browser_home|browser_dashboard|browser_connect):(\d{1,4})$/.exec(raw);
  if (event) void track(event);
  else if (fault) void report(fault[1] as Area, undefined, Number(fault[2]));
  else return new Response(null, { status: 400 });
  return new Response(null, { status: 204 });
}
