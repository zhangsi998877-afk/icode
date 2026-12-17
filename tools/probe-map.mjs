import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
const state = () => page.evaluate(() => { const d = window.bridge.getCurrentLevelData(); return { levelid: d.levelid, rawLevel: d.rawLevel, devx: window.Dev.x, devy: window.Dev.y }; });
const mapInfo = () => page.evaluate(() => {
  const items = [...document.querySelectorAll(".el-carousel__item")];
  const active = items.findIndex(i => i.classList.contains("is-active"));
  const vis = [...document.querySelectorAll("span.smalli")].map((s, i) => { const r = s.getBoundingClientRect(); return { i, vis: r.width > 0 && r.height > 0 && r.left > 0 && r.top > 0 && r.left < innerWidth && r.top < innerHeight, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).filter(o => o.vis);
  return { pages: items.length, active, visibleChips: vis.map(v => v.i), n: vis.length };
});
const openMap = async () => { await page.locator("text=菜单").first().click({ timeout: 15000 }); await page.waitForTimeout(1500); };
const closeMap = async () => { await page.keyboard.press("Escape"); await page.evaluate(() => { const b = document.querySelector(".bigImg .closeImg, .chkBOx .closeImg, img.closeImg"); if (b) b.click(); }); await page.waitForTimeout(800); };
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000); await page.waitForTimeout(4000);
log("start:", JSON.stringify(await state()));
await openMap();
log("map:", JSON.stringify(await mapInfo()));
// click visible chip index 1
for (const chipIdx of [1, 3]) {
  const mi = await mapInfo();
  const vis = await page.evaluate(() => [...document.querySelectorAll("span.smalli")].map((s, i) => { const r = s.getBoundingClientRect(); return { i, ok: r.width > 0 && r.height > 0 && r.left > 0 && r.top > 0 && r.left < innerWidth && r.top < innerHeight, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).filter(o => o.ok));
  const t = vis.find(v => v.i === chipIdx) || vis[1];
  await page.mouse.click(t.x, t.y);
  await page.waitForTimeout(3000);
  log(`click visible chip domIdx=${t.i} (page active=${mi.active}) ->`, JSON.stringify(await state()));
}
// advance carousel twice, click chip
for (let k = 0; k < 2; k++) { await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); }); await page.waitForTimeout(1200); }
log("map after 2x right:", JSON.stringify(await mapInfo()));
{
  const vis = await page.evaluate(() => [...document.querySelectorAll("span.smalli")].map((s, i) => { const r = s.getBoundingClientRect(); return { i, ok: r.width > 0 && r.height > 0 && r.left > 0 && r.top > 0 && r.left < innerWidth && r.top < innerHeight, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).filter(o => o.ok));
  log("visible chip dom indices on this page:", vis.map(v => v.i).join(","));
  for (const t of vis.slice(0, 3)) {
    await page.mouse.click(t.x, t.y); await page.waitForTimeout(2800);
    log(`  click domIdx=${t.i} ->`, JSON.stringify(await state()));
    await openMap();
    await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); });
    await page.evaluate(() => { const r = document.querySelector(".el-carousel__arrow--right"); });
    // re-advance to keep same page
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(600);
    await openMap();
    for (let k = 0; k < 2; k++) { await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); }); await page.waitForTimeout(900); }
  }
}
await browser.close();
