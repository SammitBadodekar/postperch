const env = process.env;
export const origin = new URL(env.POSTPERCH_ORIGIN || "https://postperch.xyz")
  .origin;
export const region = env.AWS_REGION || "ap-south-1";
export const site = new URL(origin).hostname;
export const mailDomain = env.MAIL_DOMAIN || "mail." + site;
const account = env.MAIL_AWS_ACCOUNT || "801632321859";
export const identityArn =
  "arn:aws:ses:" + region + ":" + account + ":identity/" + site;
export const rawBucket =
  env.MAIL_BUCKET || "postperch-inbound-" + account + "-" + region;
export const topicArn =
  env.MAIL_TOPIC ||
  "arn:aws:sns:" + region + ":" + account + ":postperch-inbound";
export const queueUrl =
  env.MAIL_QUEUE ||
  "https://sqs." + region + ".amazonaws.com/" + account + "/postperch-inbound";
