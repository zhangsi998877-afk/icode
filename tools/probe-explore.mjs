import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4000);

const probe = await page.evaluate(() => {
  const out = {};
  out.hasBridge = !!window.bridge;
  try {
    const d = window.bridge.getCurrentLevelData();
    out.currentLevelData = { levelid: d.levelid, rawLevel: d.rawLevel, MinStep: d.MinStep, MinLine: d.MinLine, defaultScale: d.defaultScale, bgImg: d.bgImg };
  } catch (e) { out.currentLevelDataErr = String(e); }
  try { out.totalLevel = window.bridge.getTotalLevel(); } catch (e) { out.totalLevelErr = String(e); }
  try { out.stageData1 = window.bridge.getStageData(1); } catch (e) { out.stageDataErr = String(e); }
  try { out.stageData28 = window.bridge.getStageData(28); } catch (e) {}
  try { out.defaultCode1 = String(window.bridge.getDefaultCode(1)).slice(0, 80); } catch (e) { out.defaultCodeErr = String(e); }
  try { out.defaultCode28 = String(window.bridge.getDefaultCode(28)).slice(0, 80); } catch (e) {}
  // internals
  out.globals = ["QiQi", "Dev", "Spaceship", "Airship", "Flyer", "Energy", "Solar", "_inGame", "_code_is_running", "editor", "cc"]
    .map(k => k + "=" + (typeof window[k])).join(" ");
  try { out.qiqi = window.QiQi ? Object.keys(window.QiQi).slice(0, 40) : null; } catch (e) { out.qiqiErr = String(e); }
  try { out.devKeys = window.Dev ? Object.keys(window.Dev).slice(0, 40) : null; } catch (e) {}
  // canvas
  const c = document.querySelector("canvas");
  out.canvas = c ? { w: c.width, h: c.height } : null;
  return out;
});
console.log(JSON.stringify(probe, null, 1));
await browser.close();
