# PostPerch production

Run from the repository root on the provisioned operator Mac. Use Bun, Node 24, Pulumi, a cached Wrangler CLI, the AWS profile for account 801632321859 and the SSH alias `kvm4`. The production host already has Docker Compose, systemd and Caddy.

```sh
bun install --frozen-lockfile
bun run typecheck
npm ci --prefix infra
npm test --prefix infra
infra/pp preview --refresh
infra/pp up
curl -fsSi https://postperch.xyz/health
```

The wrapper uses a local Pulumi backend in `~/.local/share/postperch`. Preserve the state and passphrase securely before switching machines. The R2 database dumps do not include these files. The production stack adopts the existing SES identity and R2 bucket. It manages lifecycle rules and runs the Worker and host deployment scripts when their inputs change. A Pulumi refresh alone cannot detect manual edits inside those scripts' targets.

## Access and ownership

- The host bootstrap generates missing credentials only. The root-only files in `/opt/postperch` are `.env` for PostgreSQL, `auth.env` for Better Auth, Google and SES, `billing.env` for Dodo, and `backup.key` for uploads. Back them up separately. New hosts require the scoped IAM credentials in `POSTPERCH_AWS_KEY_ID` and `POSTPERCH_AWS_KEY_SECRET` plus Infisical access to the production Shadowclips project. Never use the operator AWS profile as the app identity.
- PostPerch uses a dedicated web client and consent screen in Google Cloud project `postperch-xyz`. Keep the Google ownership TXT record in Pulumi for Search Console. After a client rotation, use `ops/rotate-google` to sync the production pair from Infisical and run a red/blue release. Its origin is `https://postperch.xyz` and its redirect is `https://postperch.xyz/api/auth/callback/google`. Bootstrap reads `POSTPERCH_GOOGLE_CLIENT_ID` and `POSTPERCH_GOOGLE_CLIENT_SECRET` from Infisical production. Google client settings and the IAM access key remain externally managed.
- AWS IAM reads are denied to the current CLI profile. With a deployment identity that can manage the dedicated user and inline policy, run `infra/pp config set manageIam true` and preview the imports. The policies are in `ops/sender.json` and `infra/runtime-policy.json`.
- A dedicated Cloudflare provider manages the apex and three SES DKIM records in `postperch.zone` plus the receiving MX in `index.ts`. The token is limited to DNS Edit on postperch.xyz. Its encrypted value and the record IDs are in the production stack configuration. Rotate with `infra/pp config set --secret dnsToken` using the interactive prompt. Wrangler handles R2 and Workers separately.
- Dodo uses the existing merchant account with the dedicated PostPerch brand. The provisioning script checks brand assignment for both plans and configures policy URLs. Dedicated PostPerch product IDs and a separate signed endpoint at `/billing/event` isolate subscription handling. The endpoint filters events by product and workspace metadata. Run `ops/configure-billing dev` for sandbox checkout creation. Use `ops/configure-billing prod` to provision the two live products, create or reuse the webhook, and install billing.env on kvm4. Run it before the first release on a new production host. Recreate the API slots through successive releases after rotating credentials. No live purchase is part of the checks.

## Inbound deployment permissions

The customer-managed AWS policy `PostPerchInboundPulumi` is attached to the `cli` deployment identity. Its source is `inbound-policy.json`. The attachment is managed outside the stack because the deployment identity cannot administer IAM. Never attach it to the sign-in service. It allows managing the PostPerch inbound bucket, topic and queues. SES receipt rule operations can affect all receiving rules in Mumbai. Check for an existing active rule set before activation. The policy grants no IAM administration or access to read message bodies. The runtime identity postperch-auth has the separate mailbox and login policies. It can read raw mail, acknowledge SQS messages and send from PostPerch. Keep this credential out of client SDKs.

## Mail routing and operations

The Mumbai SES rule accepts mail for `mail.postperch.xyz`. S3 stores the original MIME in the private raw prefix, with seven-day expiry. SES publishes the receipt and envelope recipients to SNS. SNS delivers to SQS. The worker consumes the queue and inserts the message, files, usage, event and webhook tasks in one transaction per inbox. SES bounce and complaint events use the same topic. Permanent bounces and complaints suspend sending. Investigate the provider feedback before removing a suspension.

Run `ssh kvm4 'cd /opt/postperch && docker compose logs --tail 100 worker'` for processing errors. Inspect the `postperch-inbound-dlq` queue in ap-south-1 after repeated failures. Raw mail and both queues expire after seven days. A failed webhook remains in delivery with attempts=8 until its event or endpoint is removed.

For the live smoke test, run the following from the repo root. This sends real test mail between ephemeral addresses and to the SES bounce simulator. The script uses the service key already inside the worker. Never log raw signup links, mail bodies or authorization headers.

```sh
ssh kvm4 'cd /opt/postperch && docker compose exec -T worker bun -' < tests/live.js
```

## Custom receiving subdomains

A paid owner must first publish the TXT proof and a single SES MX on a dedicated subdomain, then click Verify DNS. After checking ownership, run `ops/domain agents.example.com` with the actual subdomain. Review the Pulumi plan for the additional recipient and SES identity. Have the owner publish the generated DKIM CNAMEs and rerun after SES verification. The script enables the claim only after checking the proof, routing and identity. The worker rechecks the records and pauses delivery when proof ages beyond 48 hours. Custom domains support receiving only.

## Self-hosting

On a Linux Docker Compose host, use a separate checkout, HTTPS reverse proxy to 127.0.0.1:4200, and your own AWS and Google projects. The checked-in Pulumi production stack targets the hosted account and should not be applied unchanged to another account. Use `mail.ts` as the reference for the bucket, topic, queues and rules. Provision a verified SES identity matching the site hostname and a receiving MX for the mail subdomain. Authorize the Google redirect at `/api/auth/callback/google` on your site.

For a fresh installation, run the following once. Preserve all generated secrets across upgrades.

```sh
umask 077
set -C
printf 'POSTGRES_PASSWORD=%s\nAPP_PASSWORD=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env
printf 'BETTER_AUTH_SECRET=%s\n' "$(openssl rand -hex 32)" > auth.env
touch billing.env
```

Add `POSTPERCH_ORIGIN`, `SELF_HOST_OWNER` (the single allowed email address), `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `MAIL_AWS_ACCOUNT`, `MAIL_DOMAIN`, `MAIL_BUCKET`, `MAIL_TOPIC` (ARN) and `MAIL_QUEUE` (URL) to auth.env. The owner gets Pro limits without billing. Run `ops/release` twice to initialize both slots. Configure your own backup target before storing real mail. The production R2 Worker URL is account-specific.

## Release and rollback

Caddy terminates TLS. A dedicated Nginx router on 127.0.0.1:4200 sends traffic to the live slot. Check the X-Postperch-Slot response header. The inactive slot builds first, applies Better Auth migrations, and must pass a database health check before the router reloads. Both slots share one PostgreSQL volume. Use backward-compatible migrations and defer destructive changes until the old release is retired.

```sh
ssh kvm4 'cd /opt/postperch && ops/release rollback'
curl -fsSi https://postperch.xyz/health
```

Rollback switches application traffic only. The queue worker runs separately and remains on its deployed version. Roll back its source separately if needed. Inspect the standby release before switching. Pulumi will deploy again when the source hash changes.

## Recovery

The systemd timer runs at 02:00 UTC. The Worker accepts a checksum-verified upload once per UTC date. R2 expires objects under `daily/` after seven days. The upload URL cannot list, download or delete backups. A second upload on the same UTC day returns 409. Check the latest run with `ssh kvm4 'journalctl -u postperch-backup -n 12'`.

Use an unused database name and the desired UTC date. Run in Bash with an authenticated Wrangler session. Restore only into a fresh database owned by postperch.

```bash
set -eo pipefail
day=$(date -u +%F)
ssh kvm4 'cd /opt/postperch && docker compose exec -T db createdb -U postgres -O postperch pp_restore_check'
npx --offline wrangler r2 object get "postperch-backups/daily/$day.dump.gz" --remote --pipe |
  gzip -dc |
  ssh kvm4 'cd /opt/postperch && docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U postperch -d pp_restore_check'
ssh kvm4 'cd /opt/postperch && docker compose exec -T db psql -U postperch -d pp_restore_check -c "\dt"'
```

Verify the restored data before planning any cutover. The current single-request Worker upload needs monitoring as compressed dumps grow.

## Production checks

Set SUPPORT_DESTINATION in the root-only auth.env on the PostPerch host. The support, privacy, security and abuse aliases forward plain text to that address. Verify the sender independently before acting on a request. Never ask for passwords, API keys or login codes. Attachments are omitted.

The postperch-check timer checks the public health endpoint, worker queue heartbeat and backup freshness every five minutes. Two matching failed checks cause an SES alert. Inspect the postperch-check and postperch-backup systemd journals for failures. This monitor runs on the same VPS and cannot report total host loss or loss of outbound connectivity.

From the repository root, run `ops/restore-check YYYY-MM-DD` with Wrangler R2 read access and SSH access to kvm4. This streams the selected dump into a temporary network-isolated PostgreSQL container and checks the mailbox schema. For a supplemental snapshot use YYYY-MM-DD-HHMMSS in UTC. The temporary database uses a 512 MiB memory filesystem. Increase capacity before restoring larger databases. No production database is overwritten.

## Customer requests

Confirm account ownership before acting. First paid purchases have a seven-calendar-day refund window. Check order details in Dodo Payments, process eligible refunds there and verify that renewal stops and access is reconciled. A refund alone may leave a subscription active. For immediate closure of a paid account, resolve billing first. Do not request or accept account secrets in email. Retain only correspondence needed to resolve the request.

## Product analytics and errors

Both services are optional. Set SENTRY_DSN and POSTHOG_PROJECT_TOKEN in the host's root-only auth.env and roll out both API and worker containers when changing them. Use the PostPerch project token for PostHog US ingestion. Never use personal API keys. Missing configuration disables that provider.

PostHog records counts of views, setup actions, authentication, inbox creation, MCP activity and billing transitions. Each event has an independent random ID. Use total event counts, since distinct IDs do not represent unique users. Browser events are untrusted and must never drive access or payment decisions.

Sentry groups errors by component and code location. The application strips exception messages and excludes request payloads, cookies, addresses, credentials, and mail. Repeated reports from the same component are suppressed for 30 seconds per process. Delivery is best effort, with a three-second timeout and a bound on concurrent requests. Check service logs for telemetry rejection or timeout warnings.

Run `CHROME_CHANNEL=chrome BROWSER_TEST=1 bun run test` with Chrome installed to verify the browser signals along with payload filtering and provider failure tests. The tests use isolated storage and mock outbound telemetry.
