#!/usr/bin/env bun
import { PostPerch } from "../sdk/postperch";
import { writeFile } from "node:fs/promises";
const [cmd, ...args] = process.argv.slice(2);
const help =
  "postperch inboxes | create NAME [DOMAIN] | messages [INBOX] [OFFSET] | read ID | download ID FILE | send INBOX TO SUBJECT BODY | reply ID BODY | wait [CURSOR] [SECONDS] | listen [CURSOR]";
if (!cmd || cmd === "--help") {
  console.log(help);
  process.exit(0);
}
if (!process.env.POSTPERCH_API_KEY) throw Error("Set POSTPERCH_API_KEY");
const p = new PostPerch(
  process.env.POSTPERCH_API_KEY,
  process.env.POSTPERCH_URL,
);
const [a, b, c, d] = args;
const commands: Record<string, () => Promise<unknown>> = {
  inboxes: () => p.inboxes(),
  create: () => p.create(a, b),
  messages: () => p.messages(a, Number(b ?? 0)),
  read: () => p.read(a),
  download: async () => {
    await writeFile(b, new Uint8Array(await p.download(a)), {
      flag: "wx",
      mode: 0o600,
    });
    return { file: b };
  },
  send: () => p.send(a, b, c, d),
  reply: () => p.reply(a, b),
  wait: () => p.wait(a, Number(b ?? 120)),
  listen: async () => {
    for await (const e of p.listen(a)) console.log(JSON.stringify(e));
  },
};
if (!Object.hasOwn(commands, cmd)) throw Error(help);
console.log(JSON.stringify(await commands[cmd](), null, 2));
