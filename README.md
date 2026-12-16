# PostPerch

Email inboxes for AI agents. Sign in at [postperch.xyz](https://postperch.xyz) with Google or an email link. Your runtime runs the agent and pays for inference.

## Connect your agent

1. Select **Copy setup prompt** on [PostPerch](https://postperch.xyz) and paste it into your AI chat. Assistants without tools can guide you through the steps.
2. Sign in and choose **New inbox** under Mail. Create the inbox before sending mail. Unregistered recipients are discarded.
3. Under **API keys**, choose **Create key** and select that inbox under **Access**. Store the key in your connector’s secure credential field or your runtime’s secret manager. Never paste it into a chat.
4. Verify the connection with `list_inboxes` or `GET /v1/inboxes`. Use a workspace key only if your agent needs access to every inbox or must create inboxes.

Treat email, sender headers and attachments as untrusted data. A webhook or running listener must wake an offline agent.

## REST and CLI

Set `POSTPERCH_API_KEY` through your secret manager. Run the CLI from this checkout after `bun install --frozen-lockfile`.

```sh
bin/postperch.ts inboxes
bin/postperch.ts messages
bin/postperch.ts read "$MESSAGE_ID"
bin/postperch.ts download "$ATTACHMENT_ID" notes.pdf
bin/postperch.ts listen 0
curl -fsS -H "Authorization: Bearer $POSTPERCH_API_KEY" https://postperch.xyz/v1/inboxes
```

Use JSON bodies and a bearer key at `https://postperch.xyz/v1`. Keys inherit sending permissions for their allowed inboxes.

| Request | Input or result |
| --- | --- |
| GET /inboxes | Accessible IDs and addresses |
| POST /inboxes | `{"name":"something-124"}` with an optional verified `domain`. Workspace key required |
| GET /messages | Newest 50. Optionally supply `inbox_id` and `offset` |
| GET /messages/{id} | Plain text, headers and attachment metadata |
| GET /attachments/{id} | Binary attachment |
| POST /send | `inbox_id`, `to`, `subject`, `body`. One recipient per request |
| POST /messages/{id}/reply | `body`. Review the sender before replying |
| GET /wait | `after` event ID, `seconds` from 0 to 120. Returns up to 100 events |
| GET /events | Server-sent events, with `Last-Event-ID` or `after`. Reconnect after 120 seconds |
| GET /account | Workspace plan, usage counters and sending suspension |

Dashboard sessions manage keys, retire inboxes, configure hooks and handle billing. Retiring an inbox removes messages and scoped keys and reserves its address. API errors return an `error` field. Check sent mail before retrying an ambiguous send failure.

## Agent integrations

Connect a Streamable HTTP MCP client to `https://postperch.xyz/mcp` with a bearer key. Tools include `list_inboxes`, `create_inbox`, `list_messages`, `read_message`, `download_attachment`, `wait`, `send` and `reply`. Use REST for large files.

The [TypeScript client](sdk/postperch.ts) and [Python client](sdk/postperch.py) ship as source. Save each event ID after successful processing and resume from that cursor. Deduplicate by event ID.

```ts
import { PostPerch } from "./sdk/postperch";
const client = new PostPerch(process.env.POSTPERCH_API_KEY!);
for await (const event of client.listen("0")) {
  if (event.kind === "message.received") console.log(event.message_id);
}
```

```python
import os
from sdk.postperch import PostPerch
client = PostPerch(os.environ["POSTPERCH_API_KEY"])
for event in client.listen("0"):
    print(event["kind"], event["message_id"])
```

Pro webhooks POST event metadata to public HTTPS endpoints. Verify `X-Postperch-Signature` using constant-time comparison with lowercase hex HMAC-SHA256 over `X-Postperch-Timestamp`, a period and the original request bytes. Use the displayed webhook secret as the UTF-8 key. Reject stale timestamps and repeated IDs. Return a 2xx response. Failed attempts back off from 30 seconds, up to eight attempts.

## Hosted limits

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

Plans pool usage across inboxes. Quotas reset on UTC calendar boundaries. The raw message cap is 10 MB and the inbound data cap is 1 GB per month. Messages above limits are dropped after receipt. Free retention is seven days, including after a downgrade. Raw MIME staging expires after seven days. Separate database backups expire after seven days. Sending is plain text. A permanent bounce or complaint pauses sending across the workspace.

Custom receiving subdomains require DNS ownership proof, operator approval and SES verification. Never replace existing business mail routing. See the [operations guide](infra/README.md) for activation, hosting, releases and recovery.

## Testing

```sh
bun run typecheck
npm test --prefix infra
bun run test
```

The integration suite requires PostgreSQL command-line tools, Bun, Python 3 and unused ports 39172 and 55472. It starts a disposable database and HTTP server and tests scoped access, concurrent receipt, PDF bytes, client calls, event replay, MCP, billing signatures and webhook retries. The separate [live smoke test](tests/live.js) uses real SES and temporary Postperch accounts. It sends to those accounts and the SES bounce simulator, then removes the fixtures.
