import { betterAuth } from "better-auth";
import { magicLink } from "better-auth/plugins";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { Pool } from "pg";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(name + " is required");
  return value;
}

const ses = new SESv2Client({ region: "ap-south-1" });
export const pool = new Pool({ connectionString: required("DATABASE_URL"), max: 5 });
export const auth = betterAuth({
  appName: "PostPerch",
  baseURL: "https://postperch.xyz",
  secret: required("BETTER_AUTH_SECRET"),
  database: pool,
  advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
  rateLimit: { enabled: true, customRules: { "/sign-in/magic-link": { window: 60, max: 3 } } },
  socialProviders: {
    google: { clientId: required("GOOGLE_CLIENT_ID"), clientSecret: required("GOOGLE_CLIENT_SECRET") },
  },
  plugins: [magicLink({
    expiresIn: 600,
    storeToken: "hashed",
    async sendMagicLink({ email, url }) {
      await ses.send(new SendEmailCommand({
        FromEmailAddressIdentityArn: "arn:aws:ses:ap-south-1:801632321859:identity/postperch.xyz",
        FromEmailAddress: "login@postperch.xyz",
        Destination: { ToAddresses: [email] },
        Content: { Simple: {
          Subject: { Data: "Sign in to PostPerch" },
          Body: { Text: { Data: "Sign in within 10 minutes:\n" + url + "\nIf you didn't request this, ignore this email." } },
        } },
      }));
    },
  })],
});
