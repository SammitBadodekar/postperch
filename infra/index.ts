export { domainKeys } from "./mail";
import { active } from "./mail";
import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import * as cf from "@pulumi/cloudflare";
import * as command from "@pulumi/command";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";

const cfg = new pulumi.Config();
const domain = "postperch.xyz";
const accountId = "013745b929164ce47ff7c27f5d52d352";
const zoneId = "169446947b2e7d8298a1dcef9df8e4ac";
const bucketName = "postperch-backups";
const adopt = (id: string) => ({ protect: true, import: id });
const identity = new aws.sesv2.EmailIdentity(
  "sender",
  { emailIdentity: domain },
  adopt(domain),
);
const bucket = new cf.R2Bucket(
  "backups",
  { accountId, name: bucketName },
  adopt(accountId + "/" + bucketName + "/default"),
);

if (cfg.getBoolean("manageIam")) {
  const user = new aws.iam.User(
    "sender-user",
    { name: "postperch-auth" },
    adopt("postperch-auth"),
  );
  new aws.iam.UserPolicy(
    "mailbox-policy",
    {
      name: "PostPerchMailboxRuntime",
      user: user.name,
      policy: readFileSync("runtime-policy.json", "utf8"),
    },
    adopt("postperch-auth:PostPerchMailboxRuntime"),
  );
  new aws.iam.UserPolicy(
    "sender-policy",
    {
      name: "PostPerchLogin",
      user: user.name,
      policy: readFileSync("../ops/sender.json", "utf8"),
    },
    adopt("postperch-auth:PostPerchLogin"),
  );
}

const dnsIds = cfg.getObject<Record<string, string>>("dnsIds");
if (dnsIds) {
  const dns = new cf.Provider("postperch-dns", {
    apiToken: cfg.requireSecret("dnsToken"),
  });
  const verification = cfg.get("googleVerification");
  if (verification)
    new cf.DnsRecord(
      "google-ownership",
      {
        zoneId,
        name: domain,
        type: "TXT",
        ttl: 300,
        content: JSON.stringify(verification),
      },
      { provider: dns },
    );
  new cf.DnsRecord(
    "support-mx",
    {
      zoneId,
      name: domain,
      type: "MX",
      ttl: 300,
      priority: 10,
      content: "inbound-smtp.ap-south-1.amazonaws.com",
    },
    { provider: dns, dependsOn: [active] },
  );
  new cf.DnsRecord(
    "mail-mx",
    {
      zoneId,
      name: "mail.postperch.xyz",
      type: "MX",
      ttl: 300,
      priority: 10,
      content: "inbound-smtp.ap-south-1.amazonaws.com",
    },
    { provider: dns, dependsOn: [active] },
  );
  for (const line of readFileSync("postperch.zone", "utf8")
    .trim()
    .split("\n")) {
    const [fqdn, ttl, , type, value] = line.split(" ");
    const name = fqdn.slice(0, -1);
    if (!dnsIds[name]) throw Error("Missing Cloudflare record ID for " + name);
    new cf.DnsRecord(
      name,
      {
        zoneId,
        name,
        type,
        ttl: Number(ttl),
        content: value.replace(/\.$/, ""),
        proxied: false,
      },
      { ...adopt(zoneId + "/" + dnsIds[name]), provider: dns },
    );
  }
}
export const dkim = identity.dkimSigningAttributes.tokens;
export const storage = bucket.name;

const lifecycle = new cf.R2BucketLifecycle(
  "retention",
  {
    accountId,
    bucketName: bucket.name,
    rules: [
      {
        id: "Default Multipart Abort Rule",
        enabled: true,
        conditions: { prefix: "" },
        abortMultipartUploadsTransition: {
          condition: { type: "Age", maxAge: 604800 },
        },
      },
      {
        id: "expire-daily",
        enabled: true,
        conditions: { prefix: "daily/" },
        deleteObjectsTransition: { condition: { type: "Age", maxAge: 604800 } },
      },
    ],
  },
  { protect: true },
);

function digest(paths: string[]) {
  const hash = createHash("sha256");
  for (const path of paths)
    hash.update(path).update(readFileSync("../" + path));
  return hash.digest("hex");
}
const host = new command.local.Command("host-secrets", {
  create: "../ops/bootstrap",
  update: "../ops/bootstrap",
  triggers: [digest(["ops/bootstrap"])],
});
const publish =
  "cd ../ops/r2 && npx --offline wrangler deploy && ssh kvm4 'cat /opt/postperch/backup.key' | npx --offline wrangler secret put UPLOAD_KEY";
const upload = new command.local.Command(
  "backup-worker",
  {
    create: publish,
    update: publish,
    triggers: [digest(["ops/r2/worker.js", "ops/r2/wrangler.jsonc"])],
  },
  { dependsOn: [lifecycle, host] },
);
new command.local.Command(
  "kvm4",
  {
    create: "../ops/sync",
    update: "../ops/sync",
    triggers: [
      digest([
        ...readdirSync("../src")
          .sort()
          .map((f) => "src/" + f),
        "bun.lock",
        "package.json",
        "Dockerfile",
        ".dockerignore",
        "compose.yaml",
        "init-db.sh",
        "ops/sync",
        "ops/site",
        "ops/release",
        "ops/postperch.caddy",
        "ops/check",
        "ops/postperch-check.service",
        "ops/postperch-check.timer",
        "ops/backup",
        "ops/postperch-backup.service",
        "ops/postperch-backup.timer",
      ]),
    ],
  },
  { dependsOn: [upload, identity] },
);
