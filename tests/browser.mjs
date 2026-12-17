import { chromium } from "playwright";
import assert from "node:assert/strict";
import { createServer } from "node:http";
const base = "http://127.0.0.1:39172";
assert.equal(process.env.POSTPERCH_ORIGIN, base);
let link;
const server = createServer(async (req, res) => {
  let data = "";
  for await (const part of req) data += part;
  link = JSON.parse(data).Content.Simple.Body.Text.Data.split("\n")[1];
  res.writeHead(200, { "content-type": "application/json" });
  res.end("{}");
});
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  server.listen(39173, "127.0.0.1");
  const page = await browser.newPage({
    permissions: ["clipboard-read", "clipboard-write"],
  });
  page.setDefaultTimeout(5500);
  const errors = [];
  const signals = [];
  page.on("request", (r) => {
    if (r.url() === base + "/signals") signals.push(r.postData());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.url().includes("/assets/") && !r.ok()) errors.push(r.url());
  });
  const click = (s) => page.locator(s).click();
  const check = async (name, width) => {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => document.fonts.ready);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " overflow " + width,
    );
    if (process.env.SHOTS)
      await page.screenshot({
        path: process.env.SHOTS + "/" + name + width + ".png",
      });
  };
  await page.goto(base);
  const card = base + "/assets/postperch.png";
  for (const selector of ['[property="og:image"]', '[name="twitter:image"]'])
    assert.equal(await page.locator(selector).getAttribute("content"), card);
  const graphic = await page.request.get(card);
  assert.equal(graphic.headers()["content-type"], "image/png");
  const png = await graphic.body();
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  for (const w of [1381, 820, 701, 481, 390, 320]) {
    await check("landing", w);
    const footer = page.locator("footer");
    const aligned = await footer
      .locator("div")
      .evaluateAll((groups) =>
        groups.every((group) =>
          [...group.children].every(
            (child) =>
              Math.abs(
                child.getBoundingClientRect().left -
                  group.getBoundingClientRect().left,
              ) < 1,
          ),
        ),
      );
    assert.ok(aligned, "Footer columns at " + w);
    if (process.env.SHOTS)
      await footer.screenshot({
        path: process.env.SHOTS + "/footer" + w + ".png",
      });
  }
  await click("#copy");
  await page.waitForSelector('#result:text("Copied!")');
  assert.equal(
    await page.evaluate(() => navigator.clipboard.readText()),
    "Set up your inbox using " + base + "/llms.txt and open signup for me.",
  );
  const endpoint = base + "/mcp";
  const selectClient = (name) =>
    page.locator("#clients").getByRole("button", { name, exact: true }).click();
  for (const [name, prefix] of Object.entries({
    Codex: "codex mcp add postperch --url ",
    "Claude Code": "claude mcp add --transport http --scope user postperch ",
    "Gemini CLI": "gemini mcp add --transport http --scope user postperch ",
    Cursor: "",
    "VS Code": "",
    Other: "",
  })) {
    await selectClient(name);
    await click("#copy");
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      prefix + endpoint,
    );
    const href = await page.locator("#install").getAttribute("href");
    if (name === "Cursor") {
      const url = new URL(href);
      assert.equal(url.protocol, "cursor:");
      assert.equal(url.searchParams.get("name"), "postperch");
      assert.deepEqual(
        JSON.parse(
          Buffer.from(url.searchParams.get("config"), "base64").toString(),
        ),
        { url: endpoint },
      );
    } else if (name === "VS Code") {
      assert.ok(href.startsWith("vscode:mcp/install?"));
      assert.deepEqual(JSON.parse(decodeURIComponent(href.split("?")[1])), {
        name: "postperch",
        type: "http",
        url: endpoint,
      });
    } else assert.equal(href, null);
    for (const width of [320, 820, 1440]) await check(name, width);
  }
  await selectClient("AI prompt");
  await click("summary:first-of-type >> nth=0");
  await click('a[href="/?start=month"]');
  await page.waitForSelector("dialog[open]");
  await page.fill("#email", "browser@example.test");
  await click("form button");
  await page.waitForSelector('#status:text("Check your email")');
  assert.equal(new URL(link).origin, base);
  await page.goto(link);
  await page.waitForSelector('#title:text("Billing")');
  await page.getByRole("button", { name: "Inboxes", exact: true }).click();
  await page.waitForSelector("#reader");
  await check("empty", 1440);
  await page.waitForSelector('#reader a[href="/#setup"]');
  await click("#reader button");
  await click("#logout");
  await page.waitForURL(base + "/");
  await click('#feedback a[href="/?start=agent"]');
  await page.waitForSelector("dialog[open]");
  await page.fill("#email", "agent-setup@example.test");
  await click("form button");
  await page.waitForSelector('#status:text("Check your email")');
  await page.goto(link);
  await page.waitForSelector("dialog[open] input[name=name]");
  assert.match(
    await page.inputValue("input[name=name]"),
    /^agent-[a-f0-9-]{10}$/,
  );
  assert.equal(page.url(), base + "/app");
  await page.fill("input[name=name]", "pixel-test");
  await click("#submit");
  await page.waitForSelector('#folders button:text("pixel-test")');
  await page.goto(base + "/?start=agent");
  await page.waitForSelector('#folders button:text("pixel-test")');
  assert.equal(await page.locator("dialog[open]").count(), 0);
  for (const w of [1440, 1024, 390, 320]) await check("inbox", w);
  for (const name of [
    "Keys & connections",
    "Webhooks",
    "Domains",
    "Billing",
    "Account",
  ]) {
    await page.getByRole("button", { name, exact: true }).click();
    await page.waitForSelector('#title:text("' + name + '")');
    if (name === "Keys & connections")
      await page.waitForSelector('a[href="/#setup"]');
    await check(name, 390);
  }
  await click("#logout");
  await page.waitForURL(base + "/");
  assert.deepEqual(errors, []);
  for (const event of [
    "landing_viewed",
    "setup_prompt_copied",
    "monthly_plan_selected",
    "magic_link_requested",
    "dashboard_viewed",
  ])
    assert.ok(signals.includes(event), event);
  assert.ok(signals.every((name) => /^[a-z_]+$/.test(name)));
  console.log(
    "PASS browser onboarding, prompt copy, plan selection, inbox creation, dashboard tabs, responsive widths and logout",
  );
} finally {
  server.close();
  await browser.close();
}
