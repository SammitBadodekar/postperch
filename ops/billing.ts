import Dodo from "dodopayments";
import { spawnSync } from "node:child_process";
const key = process.env.DODO_PAYMENTS_API_KEY!;
const environment = process.env.DODO_PAYMENTS_ENVIRONMENT as
  "test_mode" | "live_mode";
if (!key || !["test_mode", "live_mode"].includes(environment))
  throw Error("Missing Dodo environment");
const client = new Dodo({ bearerToken: key, environment });
const values: Record<string, string> = {
  DODO_PAYMENTS_API_KEY: key,
  DODO_PAYMENTS_ENVIRONMENT: environment,
};
try {
  const list = (await client.products.list({ page_size: 100 })).items;
  for (const interval of ["Month", "Year"] as const) {
    const name =
      "PostPerch Pro · " + (interval === "Month" ? "Monthly" : "Annual");
    const product =
      list.find((x) => x.name === name) ??
      (await client.products.create({
        name,
        tax_category: "saas",
        price: {
          type: "recurring_price",
          currency: "USD",
          price: interval === "Month" ? 300 : 3000,
          tax_inclusive: true,
          payment_frequency_interval: interval,
          payment_frequency_count: 1,
          subscription_period_interval: "Year",
          subscription_period_count: 20,
        },
      }));
    values["DODO_" + interval.toUpperCase()] = product.product_id;
    console.log(environment, name, product.product_id);
  }
  if (environment === "test_mode") {
    for (const product_id of [values.DODO_MONTH, values.DODO_YEAR]) {
      const session = await client.checkoutSessions.create({
        product_cart: [{ product_id, quantity: 1 }],
        feature_flags: { allow_customer_editing_email: false },
        customer: { email: "postperch-smoke@example.com" },
        metadata: { postperch: "sandbox" },
        return_url: "https://postperch.xyz/",
      });
      if (!session.checkout_url) throw Error("No checkout");
      console.log("Sandbox checkout passed", product_id);
    }
    process.exit(0);
  }
  const url = "https://postperch.xyz/billing/event";
  const hook =
    (await client.webhooks.list()).data.find((h) => h.url === url) ??
    (await client.webhooks.create({
      url,
      description: "PostPerch subscriptions",
      filter_types: [
        "subscription.active",
        "subscription.renewed",
        "subscription.on_hold",
        "subscription.cancelled",
        "subscription.expired",
        "subscription.failed",
        "subscription.updated",
        "subscription.paused",
        "subscription.unpaused",
        "subscription.past_due",
      ],
    }));
  values.DODO_SECRET = (await client.webhooks.retrieveSecret(hook.id)).secret;
  if (Object.values(values).some((x) => !x || !/^[a-zA-Z0-9_./+=:-]+$/.test(x)))
    throw Error("Unexpected credentials");
  const result = spawnSync(
    "ssh",
    ["kvm4", "cd /opt/postperch && umask 077 && cat > billing.env"],
    {
      input: Object.entries(values)
        .map(([k, v]) => k + "=" + v + "\n")
        .join(""),
    },
  );
  if (result.status !== 0) throw Error("Install failed");
  console.log("Installed billing configuration");
} catch (e: any) {
  console.error(
    e.status,
    e.name,
    e.error?.code ?? e.error?.message?.slice(0, 160),
  );
  process.exit(1);
}
