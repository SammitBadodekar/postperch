import { track } from "./telemetry";
import { origin } from "./config";
import Dodo from "dodopayments";
import { Webhook } from "standardwebhooks";
import { pool } from "./auth";
import { fail } from "./store";
const env = process.env;
export async function billingEvent(req: Request) {
  if (!env.DODO_SECRET) fail(503, "Billing disabled");
  let e: any;
  try {
    e = new Webhook(env.DODO_SECRET).verify(
      await req.text(),
      Object.fromEntries(req.headers),
    );
  } catch {
    fail(401, "Invalid signature");
  }
  const s = e.data;
  if (
    !e.type?.startsWith("subscription.") ||
    !s?.product_id ||
    ![env.DODO_MONTH, env.DODO_YEAR].includes(s.product_id) ||
    !s.metadata?.postperch
  )
    return { ignored: true };
  if (!s.subscription_id || !s.customer?.customer_id || !e.timestamp)
    fail(400, "Incomplete event");
  const until = s.status === "active" ? new Date(s.next_billing_date) : null;
  const saved = await pool.query(
    `update workspace set customer=$2,subscription=$3,billing_at=$4,pro_until=$5
 where owner=$1 and (billing_at is null or billing_at<$4)
 and (subscription is null or subscription=$3 or (coalesce(pro_until,now())<=now() and $5::timestamptz is not null))`,
    [
      s.metadata.postperch,
      s.customer.customer_id,
      s.subscription_id,
      e.timestamp,
      until,
    ],
  );
  if (saved.rowCount) {
    if (e.type === "subscription.active") void track("subscription_activated");
    if (e.type === "subscription.renewed") void track("subscription_renewed");
    if (e.type === "subscription.cancelled")
      void track("subscription_cancelled");
  }
  return { ok: true };
}
export async function checkout(owner: string, plan: string) {
  if (env.SELF_HOST_OWNER || !env.DODO_PAYMENTS_API_KEY)
    fail(403, "Billing disabled");
  const d = new Dodo({
    bearerToken: env.DODO_PAYMENTS_API_KEY,
    environment: env.DODO_PAYMENTS_ENVIRONMENT as "live_mode" | "test_mode",
  });
  const {
    rows: [w],
  } = await pool.query(
    'select subscription,pro_until>now() pro,email from workspace w join "user" u on u.id=w.owner where owner=$1',
    [owner],
  );
  if (plan === "cancel" && w.pro && w.subscription) {
    await d.subscriptions.update(w.subscription, {
      cancel_at_next_billing_date: true,
    });
    void track("cancellation_requested");
    return { ok: true };
  }
  if (w.pro) fail(409, "Already subscribed");
  const product =
    plan === "month" ? env.DODO_MONTH : plan === "year" ? env.DODO_YEAR : null;
  if (!product) fail(400, "Invalid billing period");
  const result = await d.checkoutSessions.create({
    product_cart: [{ product_id: product, quantity: 1 }],
    feature_flags: { allow_customer_editing_email: false },
    customer: { email: w.email },
    metadata: { postperch: owner },
    return_url: origin + "/",
  });
  if (result.checkout_url) void track("checkout_started");
  return { url: result.checkout_url };
}
