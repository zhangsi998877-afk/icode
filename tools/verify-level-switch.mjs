// Real-browser verification of the level-select fix, targeting the chip by its own
// printed level number (span.smalli textContent) so no index arithmetic is assumed.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const TARGET = Number(process.env.T || 28);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const cfg = await (await fetch(`${IDE}/GameConfig/${GAME}.json`)).json();
const want = cfg.Mars_MarsSheetData[String(TARGET)];
console.log(`target level ${TARGET}: rawLevel=${want.rawLevel} MinStep=${want.MinStep} MinLine=${want.MinLine} bg=${want.bgImg}`);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
const apiHits = [];
page.on("request", r => { if (/getCheckPointer/.test(r.url())) apiHits.push(r.postData() || ""); });

await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4500);
await page.evaluate(() => {
  window.__goCalls = [];
  const b = window.bridge, orig = b.go.bind(b);
  b.go = function (p, s, d) { window.__goCalls.push({ pointer: p, stage: s, respLevelId: d && d.levelId }); return orig(p, s, d); };
});
const read = () => page.evaluate(() => { const d = window.bridge.getCurrentLevelData(); return { levelid: d.levelid, rawLevel: d.rawLevel, bg: d.bgImg, MinStep: d.MinStep, MinLine: d.MinLine, header: (((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[0]) }; });
const before = await read();
log("before:", JSON.stringify(before));

// Walk the carousel pages; on each, look for the ACTIVE page's chip labelled TARGET.
let clicked = null;
await page.locator("text=菜单").first().click({ timeout: 15000 });
await page.waitForTimeout(1800);
for (let pg = 0; pg < 12 && !clicked; pg++) {
  if (pg > 0) { await page.evaluate(() => document.querySelector(".el-carousel__arrow--right")?.click()); await page.waitForTimeout(800); }
  const pt = await page.evaluate((t) => {
    const item = [...document.querySelectorAll(".el-carousel__item")].find(e => e.classList.contains("is-active"));
    if (!item) return null;
    const s = [...item.querySelectorAll("span.smalli")].find(x => (x.textContent || "").trim() === String(t));
    if (!s) return null;
    const r = s.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, label: (s.textContent || "").trim() };
  }, TARGET);
  if (pt) clicked = { pg, ...pt };
}
log("found chip:", JSON.stringify(clicked));
if (!clicked) { console.log("FAIL: no chip labelled " + TARGET); await browser.close(); process.exit(1); }
await page.evaluate(() => { window.__goCalls = []; });
await page.mouse.click(clicked.x, clicked.y);
await page.waitForTimeout(4500);

const after = await read();
const calls = await page.evaluate(() => window.__goCalls);
const last = calls[calls.length - 1] || null;
log("after :", JSON.stringify(after));
log("bridge.go:", JSON.stringify(calls));
log("api body :", apiHits[apiHits.length - 1]);
await page.screenshot({ path: `evidence/verify-level${TARGET}.png` });

const ok = !!last && last.pointer === TARGET && last.stage === TARGET
  && after.levelid === TARGET && after.rawLevel === want.rawLevel && after.bg === want.bgImg
  && new RegExp("^" + TARGET + "\\s*/").test(after.header || "");
console.log("\n### LEVEL SWITCH level " + TARGET + ":", ok ? "PASS" : "FAIL");
console.log("    header      :", before.header, "->", after.header);
console.log("    stage built :", last && last.stage, "(want " + TARGET + ")");
console.log("    map rawLevel:", before.rawLevel, "->", after.rawLevel, "(want " + want.rawLevel + ")");
console.log("    background  :", after.bg, "(want " + want.bgImg + ")");
console.log("    MinStep/MinLine:", after.MinStep + "/" + after.MinLine, "(want " + want.MinStep + "/" + want.MinLine + ")");
await browser.close();
process.exit(ok ? 0 : 1);
