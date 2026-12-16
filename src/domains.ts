import { region, mailDomain, site } from "./config";
import { resolveTxt, resolveMx } from "node:dns/promises";
import { pool } from "./auth";
import { fail, secret, transaction } from "./store";
import { z } from "zod";
export const defaultDomain = mailDomain;
const mx = "inbound-smtp." + region + ".amazonaws.com";
export async function verify(domain: string, proof: string) {
  const txt = await resolveTxt("_postperch." + domain).catch(() => []);
  if (!txt.some((r) => r.join("") === proof)) return false;
  const records = await resolveMx(domain).catch(() => []);
  return records.length === 1 && records[0].exchange.toLowerCase() === mx;
}
export async function domains(owner: string, method: string, b: any) {
  const current = async () =>
    (
      await pool.query(
        "select domain,proof,verified_at,enabled from domain_claim where owner=$1",
        [owner],
      )
    ).rows[0];
  if (method === "GET") return (await current()) ?? null;
  if (method !== "POST") fail(405, "Unsupported method");
  if (b.verify) {
    const claim = await current();
    if (!claim || !(await verify(claim.domain, claim.proof)))
      fail(409, "Verify the TXT record and a single SES MX record first");
    await pool.query(
      "update domain_claim set verified_at=now() where owner=$1 and proof=$2",
      [owner, claim.proof],
    );
  } else {
    const domain = z
      .string()
      .trim()
      .toLowerCase()
      .max(200)
      .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.){2,}[a-z]{2,63}$/)
      .parse(b.domain);
    if (domain.endsWith("." + site)) fail(400, "Reserved domain");
    await transaction(owner, async (db, pro) => {
      if (!pro) fail(403, "Pro required");
      const r = await db.query(
        `insert into domain_claim(owner,domain,proof) values($1,$2,$3) on conflict(owner)
    do update set domain=excluded.domain,proof=excluded.proof where domain_claim.verified_at is null`,
        [owner, domain, "postperch=" + secret()],
      );
      if (!r.rowCount) fail(409, "Domain already verified");
    });
  }
  return current();
}
