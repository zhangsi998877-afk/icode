// What is actually 404ing, and which UI boxes end up transparent?
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
const failed = new Map();
page.on("response", r => { if (r.status() >= 400) failed.set(r.url(), r.status()); });
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(5000);
// open the menu (adds map images)
await page.locator("text=菜单").first().click({ timeout: 15000 }).catch(() => {});
await page.waitForTimeout(2000);
const imgReport = await page.evaluate(() => {
  const out = { totalImgEls: document.images.length, broken: [], byDir: {} };
  for (const im of document.images) {
    const src = im.getAttribute("src") || "";
    const dir = src.split("/").slice(0, 4).join("/");
    out.byDir[dir] = (out.byDir[dir] || 0) + 1;
    if (im.complete && im.naturalWidth === 0) out.broken.push(src);
  }
  // computed background of key chrome
  const probe = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return { sel, missing: true };
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return { sel, w: Math.round(r.width), h: Math.round(r.height), bgImage: cs.backgroundImage.slice(0, 90), bgColor: cs.backgroundColor, opacity: cs.opacity };
  };
  out.chrome = [".headInfo", ".headBtn", ".currentLevel", ".headLanguage", "#app", ".regionImges", ".chkBOx", ".bigImg"].map(probe);
  return out;
});
console.log("HTTP >=400 responses:", failed.size);
[...failed.entries()].slice(0, 25).forEach(([u, s]) => console.log("  ", s, u.replace(IDE, "")));
console.log("\nimg elements:", imgReport.totalImgEls, "broken:", imgReport.broken.length);
console.log("byDir:", JSON.stringify(imgReport.byDir, null, 1));
console.log("\nchrome computed styles:");
imgReport.chrome.forEach(c => console.log("  ", JSON.stringify(c)));
await page.screenshot({ path: "evidence/probe-transparency.png" });
await browser.close();
