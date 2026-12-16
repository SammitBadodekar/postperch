import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { identityArn, mailDomain, region } from "./config";
const { INCIDENT, SUPPORT_DESTINATION } = process.env;
if (!INCIDENT || !SUPPORT_DESTINATION)
  throw Error("Missing incident or operator");
await new SESv2Client({ region }).send(
  new SendEmailCommand({
    FromEmailAddressIdentityArn: identityArn,
    FromEmailAddress: "support@" + mailDomain,
    Destination: { ToAddresses: [SUPPORT_DESTINATION] },
    Content: {
      Simple: {
        Subject: { Data: "PostPerch service alert" },
        Body: {
          Text: {
            Data:
              "PostPerch health checks failed:" +
              INCIDENT +
              ". Check the postperch-check service journal on kvm4.",
          },
        },
      },
    },
  }),
);
