import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import PostalMime from "postal-mime";
import { identityArn, mailDomain, region, site } from "./config";
import { pool } from "./auth";
import { hash } from "./store";

const ses = new SESv2Client({ region });
const roles = ["support", "privacy", "abuse", "security"];
export async function forwardSupport(
  raw: Uint8Array,
  recipients: string[],
  provider: string,
) {
  const target = process.env.SUPPORT_DESTINATION;
  const role = roles.find((r) =>
    recipients.some((x) => x.toLowerCase() === r + "@" + site),
  );
  if (!target || !role || raw.length > 10_000_000) return;
  const mail = await PostalMime.parse(raw);
  const sender = mail.from && "address" in mail.from ? mail.from.address : "";
  if (
    !sender ||
    [target, "support@" + mailDomain].includes(sender.toLowerCase()) ||
    !/^[^\s@<>]+@[^\s@<>]+$/.test(sender)
  )
    return;
  const key = hash(provider);
  const claim = await pool.query(
    "insert into support_delivery(digest) values($1) on conflict do nothing returning digest",
    [key],
  );
  if (!claim.rowCount) return;
  try {
    const text = (mail.text || mail.html?.replace(/<[^>]*>/g, " ") || "").slice(
      0,
      100000,
    );
    await ses.send(
      new SendEmailCommand({
        FromEmailAddressIdentityArn: identityArn,
        FromEmailAddress: "support@" + mailDomain,
        Destination: { ToAddresses: [target] },
        ReplyToAddresses: [sender],
        Content: {
          Simple: {
            Subject: {
              Data:
                "PostPerch · " +
                role +
                " · " +
                (mail.subject || "").replace(/[\r\n]/g, " ").slice(0, 120),
            },
            Body: {
              Text: {
                Data:
                  "External message. Verify the sender before acting. Attachments omitted.\nFrom: " +
                  sender +
                  "\n\n" +
                  text,
              },
            },
          },
        },
      }),
    );
  } catch (e) {
    await pool.query("delete from support_delivery where digest=$1", [key]);
    throw e;
  }
}
