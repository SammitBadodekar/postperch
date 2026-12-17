import { track, report } from "./telemetry";
import { region, origin, site, identityArn } from "./config";
import { betterAuth } from "better-auth";
import { AsyncLocalStorage } from "node:async_hooks";
import { mcp } from "@better-auth/mcp";
import { magicLink, jwt } from "better-auth/plugins";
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
export const grant = new AsyncLocalStorage<string>();
export const resource = origin + "/mcp";
export const auth = betterAuth({
  appName: "PostPerch",
  baseURL: origin,
  secret: required("BETTER_AUTH_SECRET"),
  database: pool,
  databaseHooks: {
    user: {
      create: {
        after: async () => {
          void track("signup_completed");
        },
      },
    },
    session: {
      create: {
        after: async () => {
          void track("signin_completed");
        },
      },
    },
  },
  logger: {
    level: "error",
    log: (level) => {
      void report("authentication");
      console.error("Authentication provider", level);
    },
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
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      resource,
      loginPage: origin + "/connect/login",
      consentPage: origin + "/connect/consent",
      scopes: ["mail", "offline_access"],
      clientRegistrationDefaultScopes: ["mail", "offline_access"],
      clientRegistrationRequirePKCE: true,
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      grantTypes: ["authorization_code", "refresh_token"],
      postLogin: {
        page: origin + "/connect/consent",
        shouldRedirect: () => false,
        consentReferenceId: () => grant.getStore(),
      },
      customAccessTokenClaims: ({ referenceId }) => ({
        postperchGrant: referenceId,
      }),
    }),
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
