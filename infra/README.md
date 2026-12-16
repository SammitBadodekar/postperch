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

- The host bootstrap generates missing credentials only. The root-only files in `/opt/postperch` are `.env` for PostgreSQL, `auth.env` for Better Auth, Google and SES, and `backup.key` for uploads. Back them up separately. New hosts require the scoped IAM credentials in `POSTPERCH_AWS_KEY_ID` and `POSTPERCH_AWS_KEY_SECRET` plus Infisical access to the production Shadowclips project. Never use the operator AWS profile as the app identity.
- The Google client belongs to Shadowclips. Keep the authorized redirect `https://postperch.xyz/api/auth/callback/google` alongside existing redirects. Google client settings and the IAM access key remain externally managed.
- AWS IAM reads are denied to the current CLI profile. With a deployment identity that can manage the dedicated user and inline policy, run `infra/pp config set manageIam true` and preview the imports. The policy document is in `ops/sender.json`.
- A dedicated Cloudflare provider manages the apex and three SES DKIM records in `postperch.zone`. The token is limited to DNS Edit on postperch.xyz. Its encrypted value and the record IDs are in the production stack configuration. Rotate with `infra/pp config set --secret dnsToken` using the interactive prompt. Wrangler handles R2 and Workers separately.
- Dodo's existing products belong to another app. No live checkout, webhook or billing keys are configured for PostPerch.

## Inbound deployment permissions

The customer-managed AWS policy `PostPerchInboundPulumi` is attached to the `cli` deployment identity. Its source is `inbound-policy.json`. The attachment is managed outside the stack because the deployment identity cannot administer IAM. Never attach it to the sign-in service. It allows managing the PostPerch inbound bucket, topic and queues. SES receipt rule operations can affect all receiving rules in Mumbai. Check for an existing active rule set before activation. The policy grants no IAM administration or access to read message bodies. A separate runtime policy is needed for the mail worker.

## Release and rollback

Caddy terminates TLS. A dedicated Nginx router on 127.0.0.1:4200 sends traffic to the live slot. Check the X-Postperch-Slot response header. The inactive slot builds first, applies Better Auth migrations, and must pass a database health check before the router reloads. Both slots share one PostgreSQL volume. Use backward-compatible migrations and defer destructive changes until the old release is retired.

```sh
ssh kvm4 'cd /opt/postperch && ops/release rollback'
curl -fsSi https://postperch.xyz/health
```

Rollback switches application traffic only. Inspect the standby release before switching. Pulumi will deploy again when the source hash changes.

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
