import { origin } from "./config";
const pages = {
  terms: [
    "Terms of Service",
    [
      "Who runs PostPerch",
      "PostPerch is operated by an individual in India. These terms apply when you create an account or use the service. You must be at least 18 and authorized to act for anyone you represent. Contact support@postperch.xyz with questions.",
    ],
    [
      "Your agents and inboxes",
      "You control the agents, API keys and integrations you authorize. Keep credentials private, review permissions and revoke unused connections. Only use accounts and domains you are authorized to manage. Follow our <a href='/acceptable-use'>Acceptable Use Policy</a> and the rules of services your agent visits.",
    ],
    [
      "Delivery and data loss",
      "Delivery is not guaranteed. Mail may be rejected or dropped when limits are reached, including a 10 MB raw message cap and 1 GB monthly inbound limit. Do not rely on PostPerch as the only recovery method for important accounts. Export mail and change recovery addresses before closing an inbox.",
    ],
    [
      "Billing",
      "Pro renews automatically at US$3 monthly or US$30 annually until cancelled. Dodo Payments processes checkout. The final price and applicable taxes appear before payment. Cancel in Dashboard → Billing before renewal. See <a href='/refund'>Refunds and cancellation</a>. Downgrading can remove messages older than seven days.",
    ],
    [
      "Suspension and changes",
      "We may limit or suspend access for abuse, security risks, nonpayment or legal obligations. Contact support to appeal. We will communicate material changes through the service or by email. You may stop using the service and close your account.",
    ],
    [
      "Governing law",
      "Indian law governs these terms, subject to mandatory rights in your jurisdiction. Nothing here excludes rights or remedies that cannot legally be waived.",
    ],
  ],
  privacy: [
    "Privacy Policy",
    [
      "What we collect",
      "We store your sign-in email, profile information from Google if selected, authentication and session records, IP and device information, inbox addresses, email contents, headers, attachments, usage and integration settings. We receive billing identifiers and subscription status from Dodo Payments. We do not request Gmail inbox access.",
    ],
    [
      "Why we use it",
      "We use this information to authenticate you, deliver and store mail, operate integrations, enforce quotas, investigate abuse, handle support and billing, and meet legal obligations. We use session cookies for sign-in. We do not sell your mail or use it to train models.",
    ],
    [
      "Where data goes",
      "Amazon Web Services handles mail and temporary message storage in Mumbai. Our hosted server runs the application and database. Cloudflare provides DNS and R2 backups. Google provides optional sign-in. Dodo Payments handles payment details. Support requests are forwarded to the operator’s Gmail. Providers may process data outside India. We may disclose information when legally required.",
    ],
    [
      "Product analytics and diagnostics",
      "We use PostHog to count actions such as setup, sign-in, inbox creation and subscription changes. Each event has a new random identifier. Sentry receives error categories and code locations to help us fix failures. We send these reports through our server without email addresses, message contents, verification codes, request URLs or account identifiers. We do not record sessions.",
    ],
    [
      "Agent access",
      "An authorized MCP client can read the selected inbox including codes, links and attachments. API keys may cover the entire workspace. Webhooks send events to configured destinations. Each recipient may retain copies under its own policy. Revoking access in Keys & connections stops future access but cannot recall copies.",
    ],
    [
      "Retention",
      "Free mail expires after seven days. Pro mail is kept while Pro is active until the inbox or account is deleted. Free retention applies on downgrade. Raw mail staging and daily database backups have separate seven-day expiry rules. Expiry is asynchronous. Deleted inbox names remain reserved to prevent reassignment. Support correspondence and billing or security records may be retained to resolve disputes, prevent abuse or meet legal obligations.",
    ],
    [
      "Your choices",
      "Export your mailbox data or close your account under Account. Contact privacy@postperch.xyz from your sign-in address for access, correction, deletion, consent withdrawal or a grievance. We may verify your identity. Never send passwords, keys or codes.",
    ],
  ],
  refund: [
    "Refunds and cancellation",
    [
      "First purchase",
      "Request a full refund within seven calendar days of your first paid PostPerch purchase, monthly or annual. Email support@postperch.xyz from your account email with your order ID. Do not include card details.",
    ],
    [
      "What happens next",
      "We review the purchase and arrange eligible refunds through Dodo Payments to the original payment method. Bank processing times vary. Refunded Pro access ends and Free retention applies. Export older mail first.",
    ],
    [
      "Renewals",
      "Cancel in Dashboard → Billing → Cancel at renewal to stop future charges. Access continues through the paid period. Renewals and repeat purchases are outside the voluntary seven-day offer. Contact us for duplicate or incorrect charges. Applicable consumer rights and mandatory refund rules remain unaffected.",
    ],
  ],
  "acceptable-use": [
    "Acceptable Use Policy",
    [
      "Authorized tasks only",
      "Use agents for legitimate tasks on accounts you control or have permission to manage. Respect other services’ terms, verification steps and limits.",
    ],
    [
      "Prohibited activity",
      "No spam, unsolicited bulk mail, phishing, impersonation, malware, harassment, unauthorized access, account farming, evasion of bans or quotas, or attempts to bypass human checks. Never intercept another person’s verification codes.",
    ],
    [
      "Reporting",
      "Send the sender, recipient, timestamp and message ID to abuse@postperch.xyz. Redact personal data and codes. We may pause sending, restrict accounts or terminate access while investigating. Appeals go to support@postperch.xyz.",
    ],
  ],
  security: [
    "Security",
    [
      "Limit access",
      "Connect one inbox per agent. Use scoped keys and revoke unused access in Keys & connections. Treat inbound mail and files as untrusted. Verify the requesting service before using a code.",
    ],
    [
      "Report a vulnerability",
      "Email security@postperch.xyz with reproduction steps using your own test account. Do not send credentials, customer mail or attachments. Avoid accessing other accounts or disrupting service.",
    ],
  ],
  contact: [
    "Contact PostPerch",
    [
      "Help and billing",
      "For support, refunds or consumer grievances, email support@postperch.xyz. Include your account email and order ID if relevant.",
    ],
    [
      "Privacy and safety",
      "For privacy requests use privacy@postperch.xyz. Report misuse to abuse@postperch.xyz and vulnerabilities to security@postperch.xyz.",
    ],
    [
      "Before you send",
      "Use plain text. Attachments are omitted and long messages may be shortened. Do not send passwords, verification codes, payment details or API keys. Messages go to the individual operator in India.",
    ],
  ],
} as const;
export const links = Object.entries(pages)
  .map(([path, [title]]) => `<a href="/${path}">${title}</a>`)
  .join(" ");
export const sitemap =
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  ["", ...Object.keys(pages)]
    .map((p) => `<url><loc>${origin}/${p}</loc></url>`)
    .join("") +
  "</urlset>";
export function policy(path: string) {
  if (!Object.hasOwn(pages, path))
    return new Response("Not found", { status: 404 });
  const [title, ...sections] = pages[path as keyof typeof pages];
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="/assets/favicon.svg"><title>${title} · PostPerch</title>
 <style>body{max-width:720px;margin:auto;padding:36px 6% 72px;font:17px/1.65 system-ui;color:#211f19;background:white}a{color:inherit;text-decoration-color:#cf9c00;text-underline-offset:4px}header a{display:inline-flex;align-items:center;gap:10px;font-size:24px;font-weight:700;letter-spacing:-1px;text-decoration:none}h1{font-size:clamp(36px,6vw,58px);line-height:1.08;letter-spacing:-.05em;margin:70px 0 12px}h2{font-size:23px;margin:38px 0 6px;letter-spacing:-.03em}p{margin:0;color:#46433a;overflow-wrap:anywhere}footer{display:flex;flex-wrap:wrap;gap:12px 24px;border-top:1px solid #ddd;margin-top:52px;padding-top:24px;font-size:15px}</style>
 <header><a href="/"><img src="/assets/postbot.svg" alt="" width="40" height="40">PostPerch</a></header><main><h1>${title}</h1><small>Updated 17 December 2026</small>${sections.map(([heading, body]) => `<h2>${heading}</h2><p>${body.replace(/\b[a-z]+@postperch\.xyz/g, '<a href="mailto:$&">$&</a>')}</p>`).join("")}</main><footer>${links}</footer></html>`,
    { headers: { "Content-Type": "text/html; charset=utf-8" } },
  );
}
