// Definitive reproduction: hook window.bridge.go to capture EXACTLY what stage the
// canvas is told to render, and compare it with the level the student picked.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const TARGET = Number(process.env.T || 28);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);

const cfg = (await (await fetch(`${IDE}/GameConfig/${GAME}.json`)).json());

await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4500);

// hook go()
await page.evaluate(() => {
  window.__goCalls = [];
  const b = window.bridge;
  const orig = b.go.bind(b);
  b.go = function (a, c, d) { window.__goCalls.push({ pointer: a, stage: c, respLevelId: d && d.levelId, respStageId: d && d.stageId }); return orig(a, c, d); };
});
const goCalls = () => page.evaluate(() => window.__goCalls.slice());
const head = () => page.evaluate(() => { const d = window.bridge.getCurrentLevelData(); return { header: (((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[0]), ptrCfg: { levelid: d.levelid, rawLevel: d.rawLevel } }; });
log("initial go calls:", JSON.stringify(await goCalls()));
log("initial header:", JSON.stringify(await head()));

// Open the map and walk pages until a chip yields TARGET.
let found = null;
for (let pageNo = 0; pageNo < 12 && !found; pageNo++) {
  await page.locator("text=菜单").first().click({ timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1400);
  // advance carousel to pageNo
  for (let k = 0; k < pageNo; k++) { await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); }); await page.waitForTimeout(700); }
  const vis = await page.evaluate(() => [...document.querySelectorAll("span.smalli")].map((s, i) => { const r = s.getBoundingClientRect(); return { i, ok: r.width > 0 && r.height > 0 && r.left > 0 && r.top > 0 && r.left < innerWidth && r.top < innerHeight, x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).filter(o => o.ok));
  log(`carousel page ${pageNo}: ${vis.length} visible chips (dom ${vis.map(v => v.i).join(",")})`);
  for (const t of vis) {
    await page.evaluate(() => { window.__goCalls = []; });
    await page.mouse.click(t.x, t.y);
    await page.waitForTimeout(2600);
    const calls = await goCalls();
    const last = calls[calls.length - 1];
    if (last && last.pointer === TARGET) { found = { pageNo, domIdx: t.i, last }; log(`FOUND level ${TARGET}: page ${pageNo} domIdx ${t.i} -> go(${JSON.stringify(last)})`); break; }
    // reopen map at same page for the next chip
    await page.locator("text=菜单").first().click({ timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(1000);
    for (let k = 0; k < pageNo; k++) { await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); }); await page.waitForTimeout(600); }
  }
}
const after = await head();
const calls = await goCalls();
const last = calls[calls.length - 1];
log("FINAL header:", JSON.stringify(after));
log("FINAL go call:", JSON.stringify(last));
const expectRaw = cfg.Mars_MarsSheetData[String(TARGET)] && cfg.Mars_MarsSheetData[String(TARGET)].rawLevel;
log("GameConfig rawLevel for level " + TARGET + " =", expectRaw);
console.log("\n### BUG1:", (last && last.stage === TARGET) ? "canvas stage matches target" : `BUG CONFIRMED — canvas told to render stage ${last && last.stage}, backend answered levelId=${last && last.respLevelId}`);
await page.screenshot({ path: "evidence/probe-bug1-after.png" });
await browser.close();
