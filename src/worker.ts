import { report } from "./telemetry";
import { forwardSupport } from "./support";
import { region, topicArn, rawBucket, queueUrl } from "./config";
import { verify, defaultDomain } from "./domains";
import PostalMime from "postal-mime";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import {
  SQSClient,
  ReceiveMessageCommand,
  DeleteMessageCommand,
} from "@aws-sdk/client-sqs";
import { pool } from "./auth";
import { transaction, usage, record } from "./store";
import { dispatch } from "./hooks";

const config = { region };
const queue = new SQSClient(config),
  s3 = new S3Client(config);
const QueueUrl = queueUrl;
const bucket = rawBucket;
const clean = (x = "") => x.replaceAll("\0", "");
export async function ingest(
  raw: Uint8Array,
  recipients: string[],
  provider: string,
  timestamp: Date,
  envelopeFrom: string,
) {
  const targets = await pool.query(
    "select * from inbox where address=any($1) and retired is null and created <= $2",
    [recipients.map((x) => x.toLowerCase()), timestamp],
  );
  if (!targets.rowCount || raw.length > 10_000_000) return;
  const mail = await PostalMime.parse(raw);
  const files = mail.attachments.map((f) => ({
    filename: clean(f.filename || "attachment"),
    mime: clean(f.mimeType),
    data: Buffer.from(
      new Uint8Array(
        typeof f.content === "string" ? Buffer.from(f.content) : f.content,
      ),
    ),
  }));
  for (const box of targets.rows)
    await transaction(box.owner, async (db, pro) => {
      if (
        !box.address.endsWith("@" + defaultDomain) &&
        (!pro ||
          !(
            await db.query(
              "select 1 from domain_claim where owner=$1 and domain=$2 and enabled and verified_at>now()-interval '48 hours'",
              [box.owner, box.address.split("@")[1]],
            )
          ).rowCount)
      )
        return;
      const u = await usage(db, box.owner);
      if (
        u.received >= (pro ? 2500 : 100) ||
        u.storage + raw.length > (pro ? 250 : 10) * 1e6 ||
        u.inbound_bytes + raw.length > 1e9
      )
        return;
      if (
        !(
          await db.query(
            "select 1 from inbox where id=$1 and retired is null",
            [box.id],
          )
        ).rowCount
      )
        return;
      const sender =
        (mail.from && "address" in mail.from && mail.from.address) ||
        envelopeFrom;
      await record(
        db,
        box.owner,
        box.id,
        {
          provider,
          direction: "received",
          sender: clean(sender),
          recipient: box.address,
          subject: clean(mail.subject),
          body: clean(mail.text || mail.html?.replace(/<[^>]*>/g, " ") || ""),
          headers: {
            messageId: clean(mail.messageId),
            inReplyTo: clean(mail.inReplyTo),
            envelopeFrom,
          },
          size: raw.length,
        },
        files,
      );
    });
}
async function consume(body: string) {
  const notice = JSON.parse(body);
  if (notice.TopicArn !== topicArn) return;
  const { receipt, mail, notificationType } = JSON.parse(notice.Message);
  if (["Bounce", "Complaint"].includes(notificationType)) {
    if (
      notificationType === "Complaint" ||
      (notificationType === "Bounce" &&
        JSON.parse(notice.Message).bounce?.bounceType === "Permanent")
    )
      await pool.query(
        "update workspace set suspended=true where owner in (select owner from message where provider=$1 and direction='sent')",
        [mail.messageId],
      );
    await pool.query(
      "update message set headers=headers||jsonb_build_object('status',$2::text) where provider=$1 and direction='sent'",
      [mail.messageId, notificationType],
    );
    return;
  }
  if (
    notificationType !== "Received" ||
    receipt.action.bucketName !== bucket ||
    receipt.virusVerdict?.status === "FAIL"
  )
    return;
  const Key = receipt.action.objectKey;
  if (!Key.startsWith("raw/")) throw Error("Unexpected prefix");
  const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key }));
  if (!obj.Body || Number(obj.ContentLength) > 10_000_000) {
    if (obj.Body && "destroy" in obj.Body) obj.Body.destroy();
    return;
  }
  const raw = await obj.Body.transformToByteArray();
  if (receipt.spamVerdict?.status !== "FAIL")
    await forwardSupport(raw, receipt.recipients, mail.messageId);
  await ingest(
    raw,
    receipt.recipients,
    mail.messageId,
    new Date(mail.timestamp),
    mail.source,
  );
}
export async function work() {
  setInterval(async () => {
    try {
      await pool.query(
        "delete from message using workspace where workspace.owner=message.owner and not coalesce(pro_until>now(),false) and created<now()-interval '7 days'",
      );
      for (const d of (
        await pool.query(
          "select * from domain_claim where enabled and verified_at<now()-interval '24 hours' limit 20",
        )
      ).rows) {
        if (await verify(d.domain, d.proof))
          await pool.query(
            "update domain_claim set verified_at=now() where owner=$1",
            [d.owner],
          );
      }
      await pool.query(
        "delete from support_delivery where created<now()-interval '14 days'",
      );
      await pool.query(
        "delete from inbox_creation where created<now()-interval '1 day'",
      );
      await pool.query("delete from listener where expires<now()");
      await pool.query(
        "delete from usage where day < date_trunc('month',now())-interval '1 month'",
      );
    } catch (e) {
      void report("worker_retention", e);
      console.error("Retention failed");
    }
  }, 60000);
  setInterval(
    () =>
      dispatch().catch((e) => {
        void report("worker_hooks", e);
        console.error("Hook dispatch failed");
      }),
    3000,
  );
  let stopping = false;
  process.on("SIGTERM", () => {
    stopping = true;
  });
  while (!stopping) {
    try {
      const result = await queue.send(
        new ReceiveMessageCommand({
          QueueUrl,
          WaitTimeSeconds: 20,
          MaxNumberOfMessages: 1,
          VisibilityTimeout: 45,
        }),
      );
      await Bun.write("/tmp/queue-alive", "ok");
      for (const m of result.Messages ?? []) {
        try {
          await consume(m.Body!);
          await queue.send(
            new DeleteMessageCommand({
              QueueUrl,
              ReceiptHandle: m.ReceiptHandle,
            }),
          );
        } catch (e) {
          void report("worker_ingest", e);
          console.error(
            "Mail processing failed",
            m.MessageId,
            (e as Error).name,
          );
        }
      }
    } catch (e) {
      void report("worker_receive", e);
      console.error("Receive failed", (e as Error).name);
      await Bun.sleep(5000);
    }
  }
}
