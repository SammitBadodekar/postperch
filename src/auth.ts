import { region, origin, site, identityArn } from "./config";
import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { Pool } from "pg";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(name + " is required");
  return value;
}

const ses = new SESv2Client({ region });
export const pool = new Pool({
  connectionString: required("DATABASE_URL"),
  max: 5,
});
export const auth = betterAuth({
  appName: "PostPerch",
  baseURL: origin,
  secret: required("BETTER_AUTH_SECRET"),
  database: pool,
  logger: {
    level: "error",
    log: (level) => console.error("Authentication provider", level),
  },
  advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
  rateLimit: {
    enabled: true,
    customRules: { "/sign-in/magic-link": { window: 60, max: 3 } },
  },
  socialProviders: {
    google: {
      clientId: required("GOOGLE_CLIENT_ID"),
      clientSecret: required("GOOGLE_CLIENT_SECRET"),
    },
  },
  plugins: [
    magicLink({
      expiresIn: 600,
      storeToken: "hashed",
      async sendMagicLink({ email, url }) {
        if (
          process.env.SELF_HOST_OWNER &&
          process.env.SELF_HOST_OWNER.toLowerCase() !== email.toLowerCase()
        )
          return;
        await ses.send(
          new SendEmailCommand({
            FromEmailAddressIdentityArn: identityArn,
            FromEmailAddress: "login@" + site,
            Destination: { ToAddresses: [email] },
            Content: {
              Simple: {
                Subject: { Data: "Sign in to PostPerch" },
                Body: {
                  Text: {
                    Data:
                      "Sign in within 10 minutes:\n" +
                      url +
                      "\nIf you didn't request this, ignore this email.",
                  },
                },
              },
            },
          }),
        );
      },
    }),
  ],
});
