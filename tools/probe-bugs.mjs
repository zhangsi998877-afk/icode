// Reproduce the 4 user-reported bugs with hard evidence (no fixes applied yet).
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { createHash } from "node:crypto";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);

const apiCalls = [];
page.on("response", async (r) => {
  const u = r.url();
  if (/CheckPointer|checkPointer|getGameInfo|queryGameLevelSetting/.test(u)) apiCalls.push(u.replace(/^.*\//, "").slice(0, 60) + " " + r.status());
});

const snap = () => page.evaluate(() => {
  const c = document.querySelector("canvas");
  let hash = "";
  try {
    const g = c.getContext("2d");
    const d = g.getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 997) h = (h * 31 + d[i]) >>> 0;
    hash = String(h);
  } catch (e) { hash = "err:" + e.message; }
  const d = window.bridge.getCurrentLevelData();
  const body = (document.body.innerText || "").replace(/\s+/g, " ");
  return {
    header: (body.match(/(\d+)\s*\/\s*(\d+)/) || [])[0],
    dev: { x: window.Dev && window.Dev.x, y: window.Dev && window.Dev.y },
    levelData: { levelid: d.levelid, rawLevel: d.rawLevel, MinStep: d.MinStep, MinLine: d.MinLine, bgImg: d.bgImg },
    stageDataByCur: window.bridge.getStageDataByID(),
    canvasHash: hash,
    editorValue: (() => { try { return window.editor.getValue().split("\n").filter(Boolean).slice(0, 3); } catch (e) { return null; } })(),
  };
});

log("goto", GAME);
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4500);
const s1 = await snap();
log("BEFORE:", JSON.stringify(s1));

// --- BUG 1: switch to level 28 via the map
log("open 菜单 ...");
await page.locator("text=菜单").first().click({ timeout: 15000 }).catch(e => log("menu click err", e.message));
await page.waitForTimeout(1600);
const chips = await page.evaluate(() => document.querySelectorAll("span.smalli").length);
log("map chips:", chips);
const clicked = await page.evaluate(() => {
  // chip index n on page e => level = 10*(e-1)+n  (per checkPoint).  Level 28 => page 3, n=7
  const spans = [...document.querySelectorAll("span.smalli")];
  for (const sp of spans) {
    const r = sp.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.left > 0 && r.top > 0 && r.left < innerWidth && r.top < innerHeight) {
      window.__chips = window.__chips || [];
      window.__chips.push([r.x + r.width / 2, r.y + r.height / 2]);
    }
  }
  // pages are rendered in order; level 28 -> index (28-1)=27 within the flattened visible list
  if (window.__chips.length < 28) return { ok: false, visible: window.__chips.length };
  const pt = window.__chips[27];
  window.__pt = pt;
  return { ok: true, pt };
});
log("chip click:", JSON.stringify(clicked));
if (clicked.ok) { await page.mouse.click(clicked.pt[0], clicked.pt[1]); await page.waitForTimeout(4000); }
const s2 = await snap();
log("AFTER :", JSON.stringify(s2));
log("apiCalls:", apiCalls.join(" | "));
console.log("\n### BUG1 verdict:", s2.levelData.rawLevel !== s1.levelData.rawLevel && s2.canvasHash !== s1.canvasHash ? "FIXED" : "BUG CONFIRMED (canvas did not change)");
console.log("    header before/after:", s1.header, "->", s2.header);
console.log("    rawLevel before/after:", s1.levelData.rawLevel, "->", s2.levelData.rawLevel);
console.log("    canvasHash before/after:", s1.canvasHash, "->", s2.canvasHash);

await page.screenshot({ path: "evidence/probe-bug1-before-exit.png" });
await browser.close();
