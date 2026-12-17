import { chromium } from "playwright";
import { readFileSync } from "node:fs";

const font = (path) => "data:font/woff2;base64," + readFileSync("node_modules/@fontsource" + path).toString("base64");
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<style>
    @font-face{font-family:Inter;src:url(${font("-variable/inter/files/inter-latin-wght-normal.woff2")});font-weight:100 900}
    @font-face{font-family:Plex;src:url(${font("/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2")})}
    body{margin:50px 68px;background:#fffefa;color:#20221e;font:26px Plex}
    header,footer{display:flex;align-items:center;justify-content:space-between}
    header{padding-bottom:24px;border-bottom:2px solid}
    strong{display:flex;align-items:center;font:760 36px Inter;letter-spacing:-1.6px;gap:15px}
    strong svg{width:48px}
    main{display:flex;align-items:center;height:390px}
    main svg{width:416px;margin-left:auto}
    h1{font:770 90px/1.04 Inter;letter-spacing:-5.6px;margin:0}
    em{font-style:normal;background:linear-gradient(transparent 68%,#ffda36 68% 93%,transparent 93%)}
    footer{border-top:2px solid;padding-top:26px}
    b{background:#ffda36;padding:5px 14px;font-weight:400}
  </style>
  <header><strong>${readFileSync("src/postbot.svg")}PostPerch</strong>postperch.xyz</header>
  <main><h1>An inbox for<br>your <em>AI agent.</em></h1>${readFileSync("src/mailbox.svg")}</main>
  <footer><span>&gt; Sign up. Read the code. Verify.</span><b>Free to start</b></footer>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "src/postperch.png" });
} finally {
  await browser.close();
}
