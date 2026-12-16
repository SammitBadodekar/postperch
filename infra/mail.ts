import * as aws from "@pulumi/aws";
import * as p from "@pulumi/pulumi";
const name = "postperch-inbound";
const acct = "801632321859";
const raw = new aws.s3.Bucket(
  "raw-mail",
  { bucket: name + "-" + acct + "-ap-south-1" },
  { protect: true },
);
const ttl = new aws.s3.BucketLifecycleConfigurationV2("raw-expiry", {
  bucket: raw.id,
  rules: [
    {
      id: "expire",
      status: "Enabled",
      filter: { prefix: "raw/" },
      expiration: { days: 7 },
    },
  ],
});
const topic = new aws.sns.Topic("mail-topic", { name });
const dead = new aws.sqs.Queue("mail-dead", {
  name: name + "-dlq",
  messageRetentionSeconds: 604800,
});
const q = new aws.sqs.Queue("mail-queue", {
  name,
  visibilityTimeoutSeconds: 120,
  messageRetentionSeconds: 604800,
  redrivePolicy: p.jsonStringify({
    deadLetterTargetArn: dead.arn,
    maxReceiveCount: 6,
  }),
});
function grant(
  service: string,
  action: string,
  resource: p.Input<string | string[]>,
  source: p.Input<string | string[]>,
) {
  return p.jsonStringify({
    Version: "2012-10-17",
    Statement: [
      {
        Effect: "Allow",
        Principal: { Service: service + ".amazonaws.com" },
        Action: action,
        Resource: resource,
        Condition: {
          StringEquals: { "AWS:SourceAccount": acct },
          ArnEquals: { "AWS:SourceArn": source },
        },
      },
    ],
  });
}
const source =
  "arn:aws:ses:ap-south-1:" +
  acct +
  ":receipt-rule-set/" +
  name +
  ":receipt-rule/mailboxes";
const storage = new aws.s3.BucketPolicy("accept-mail", {
  bucket: raw.id,
  policy: grant("ses", "s3:PutObject", p.interpolate`${raw.arn}/raw/*`, source),
});
const publish = new aws.sns.TopicPolicy("mail-publish", {
  arn: topic.arn,
  policy: grant("ses", "sns:Publish", topic.arn, [
    source,
    "arn:aws:ses:ap-south-1:" + acct + ":identity/postperch.xyz",
  ]),
});
const deliver = new aws.sqs.QueuePolicy("mail-deliver", {
  queueUrl: q.url,
  policy: grant("sns", "sqs:SendMessage", q.arn, topic.arn),
});
const sub = new aws.sns.TopicSubscription(
  "mail-sub",
  { topic: topic.arn, protocol: "sqs", endpoint: q.arn },
  { dependsOn: [deliver] },
);
const custom =
  new p.Config().get<string>("mailDomains")?.split(",").filter(Boolean) ?? [];
export const domainKeys: Record<string, p.Output<string[]>> = {};
for (const domain of custom) {
  if (!/^[a-z0-9.-]+$/.test(domain) || domain.endsWith("postperch.xyz"))
    throw Error("Invalid mail domain");
  const verification = new aws.sesv2.EmailIdentity(
    "domain-" + domain,
    { emailIdentity: domain },
    { protect: true },
  );
  domainKeys[domain] = verification.dkimSigningAttributes.tokens;
}
const set = new aws.ses.ReceiptRuleSet("mail-set", { ruleSetName: name });
const rule = new aws.ses.ReceiptRule(
  "mail-rule",
  {
    name: "mailboxes",
    ruleSetName: set.ruleSetName,
    enabled: true,
    scanEnabled: true,
    recipients: [
      "mail.postperch.xyz",
      ...["support", "abuse", "privacy", "security"].map(
        (role) => role + "@postperch.xyz",
      ),
      ...custom,
    ],
    s3Actions: [
      {
        position: 1,
        bucketName: raw.bucket,
        objectKeyPrefix: "raw/",
        topicArn: topic.arn,
      },
    ],
  },
  { dependsOn: [storage, publish, sub, ttl] },
);
export const active = new aws.ses.ActiveReceiptRuleSet(
  "mail-active",
  { ruleSetName: set.ruleSetName },
  { dependsOn: [rule], protect: true },
);

for (const notificationType of ["Bounce", "Complaint"]) {
  new aws.ses.IdentityNotificationTopic(
    "feedback-" + notificationType.toLowerCase(),
    {
      identity: "postperch.xyz",
      notificationType,
      topicArn: topic.arn,
      includeOriginalHeaders: false,
    },
    { dependsOn: [publish, sub] },
  );
}
