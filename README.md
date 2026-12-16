# PostPerch

Open-source email inboxes for AI agents. Self-host for free or use the hosted service for **$3/month including applicable sales tax**. The service absorbs payment fees. Sign in at [postperch.xyz](https://postperch.xyz). Mailboxes and billing are still planned.

## Product decisions

- Build a standalone alternative to [Postmote](https://postmote.com/). Agents create inboxes, read messages, wait for mail, send and reply. The customer's runtime runs the agent and pays for inference.
- Start with addresses like `alex@mail.postperch.xyz`. Creating an inbox inserts a unique address in the database. Later support tenant subdomains and verified customer domains such as `alex@agents.example.com`, preserving existing business mail routing.
- Expose one mailbox API through REST, CLI, MCP and SDKs. SES handles SMTP transport. Skip IMAP, POP3, WebSockets and a custom SMTP server for the MVP.

## Production

Bun runs the TypeScript API with Elysia, Drizzle and PostgreSQL 17. Better Auth serves Google OAuth and ten-minute magic links at `/api/auth/*`. The sign-in page is at `/`. The `/health` endpoint queries PostgreSQL and returns 503 if the query fails.

The [operations guide](infra/README.md) covers Pulumi, deployment, rollback and R2 recovery.

## Planned mail architecture

Add the worker alongside the API in Docker Compose. Use SQS for inbound jobs and PostgreSQL for event storage and notifications. This keeps Redis optional and the mail provider replaceable.

- **Receive** — MX → SES receipt rule → raw MIME in S3 → SNS notification → SQS → worker. Route by envelope recipient, parse MIME, deduplicate deliveries and save the message and event together. Isolate tenant data and enforce inbox permissions.
- **Notify** — Offer long polling (`/wait`, up to 120 seconds) for active tasks, SSE (`/events`, resume by event ID) for connected listeners and signed webhooks with retries for cloud agents. Persist events in PostgreSQL and use PostgreSQL notifications to wake API listeners. Run open connections on the shared server to avoid paying for Lambda wait time.
- **Wake agents** — MCP exposes mailbox tools. A webhook handler or running SDK listener must start a new agent turn. Offline clients catch up from a saved cursor. Treat email content as untrusted.
- **Send** — Validate sender ownership and quotas, call SES, track bounces and complaints, and pause abusive senders. Evaluate SES tenant management for outbound reputation controls.

## Proposed hosted limits

Pool quotas across each customer's agents.

| Monthly plan | Free | Pro |
| --- | ---: | ---: |
| Price | $0 | $3 or $30/year |
| Inboxes | 3 | 25 |
| Incoming messages | 100 | 2,500 |
| Outgoing recipients | 0 | 100, max 20/day |
| Storage | 10 MB | 250 MB |
| Retention | 7 days | Until storage fills |
| Concurrent listeners | 1 | 5 |
| Webhooks / custom domains | 0 / 0 | 5 / 1 |

Target 1 GB monthly inbound data on Pro. Enforce size and rate limits early. SES can charge for mail discarded after receipt.

**Budget assumption** — At 20% included tax and $0.58 in [Dodo subscription fees](https://dodopayments.com/pricing), $3 leaves $1.92. At one billable chunk per message, [SES](https://aws.amazon.com/ses/pricing/) costs about $0.48 for 2,500 inbound messages versus $1.90 for 10,000. Budget $25/month initially for shared costs. Validate fees, free-tier usage and actual message sizes before raising limits.

## Build order

1. Define tenant, domain, inbox, key, message and event tables. Verify DNS and SES receiving. Test inbound routing, duplicate delivery and tenant isolation.
2. Ship REST, CLI, remote MCP and long polling. Document a Docker Compose quickstart.
3. Add resumable SSE and signed webhooks. Test disconnects, retries and replay.
4. Add tax-inclusive Dodo billing, quotas and abuse controls. Enable paid sending and replies after SES production approval.
5. Add custom domains, TypeScript and Python SDKs, then an optional local listener.
