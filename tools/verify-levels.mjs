// Sweeps every level of one track in the local IDE replica and proves that each
// one really renders: header shows "N / 120", the Cocos canvas is alive, and not
// a single request 404s (which is how a missing per-level bg/music shows up).
//
// Level switching is driven through the real IDE's own scene component
// (Canvas.enterStage), so no UI poking is involved.
//
// Usage: node tools/verify-levels.mjs <mode> <game> [from] [to] [--shots=a,b,c]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const BASE = process.env.LOCAL_BASE || "http://127.0.0.1:8080";
const IDE_BASE = process.env.LOCAL_IDE_BASE || "http://127.0.0.1:8081";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const argv = process.argv.slice(2);
const shotArg = (argv.find((a) => a.startsWith("--shots=")) || "").slice(8);
const pos = argv.filter((a) => !a.startsWith("--"));
const MODE = pos[0] ?? "1";
const GAME = pos[1] ?? "26117712";
const FROM = Number(pos[2] ?? 1);
const TO = Number(pos[3] ?? 120);
const SHOTS = new Set(shotArg.split(",").filter(Boolean).map(Number));
const OUT = join(ROOT, "evidence", "61-level-sweep", `${MODE}-${GAME}`);
mkdirSync(OUT, { recursive: true });

const failedResponses = [];
const rows = [];

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(180000);
page.on("response", (r) => {
  if (r.status() >= 400) failedResponses.push({ status: r.status(), url: r.url().replace(IDE_BASE, "").replace(BASE, "") });
});

log(`login -> IDE mode=${MODE} game=${GAME}`);
await page.goto(`${BASE}/learn_2026/login`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForSelector("input.el-input__inner", { timeout: 180000 });
const inputs = await page.$$("input.el-input__inner");
await inputs[0].fill(process.env.ICODE_ACCT);
await inputs[1].fill(process.env.ICODE_PW);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click({ timeout: 60000 });
await page.waitForURL(/userIndex/, { timeout: 120000 });
await page.waitForTimeout(2500);
// Open the IDE for exactly this track. The platform's "enter activity" button would
// reuse whatever track was entered last, so navigate to the IDE origin directly -
// same URL production hands out (ide.icode.org.cn/?highLevel=1&mode=..&game=..).
await page.goto(`${IDE_BASE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026`, {
  waitUntil: "domcontentloaded", timeout: 180000,
});
if (!(await waitForLevelRendered(page, 120000))) throw new Error("level did not render at boot");
await page.waitForFunction(() => {
  const m = document.getElementById("icode-html-loading");
  return (!m || getComputedStyle(m).display === "none") && window.__icodeLoader && window.__icodeLoader.percent >= 100;
}, { timeout: 60000 }).catch(() => {});
log("IDE booted:", page.url());

// Resolve the scene component that owns enterStage().
const wired = await page.evaluate(() => {
  const scene = window.cc.director.getScene();
  const canvas = scene.getChildByName("Canvas");
  const comps = canvas._components || [];
  for (const c of comps) {
    if (typeof c.enterStage === "function") { window.__stageComp = c; return true; }
  }
  return false;
});
if (!wired) throw new Error("Canvas.enterStage not found");
log("enterStage wired");

const readState = (n) =>
  page.evaluate((want) => {
    const text = (document.body.innerText || "").replace(/\s+/g, " ");
    const m = text.match(/(\d+)\s*\/\s*(\d+)/);
    const c = document.querySelector("canvas");
    let comp = null;
    try { comp = window.__stageComp ? window.__stageComp.data && String(window.__stageComp.data.curStage) : null; } catch {}
    // The IDE only flips _inGame from inside the loadTileMap success callback, so it is
    // the ground truth for "the maze actually built" rather than "the shell painted".
    const loadingMask = (() => {
      const el = document.getElementById("icode-html-loading");
      if (el && getComputedStyle(el).display !== "none") return "visible";
      if (window.__icodeLoader && window.__icodeLoader.percent < 100) return "loader-" + window.__icodeLoader.percent;
      return null;
    })();
    return {
      headerLevel: m ? Number(m[1]) : null,
      headerTotal: m ? Number(m[2]) : null,
      canvas: !!c,
      canvasSize: c ? c.width + "x" + c.height : null,
      compStage: comp,
      inGame: window._inGame === true,
      loadingMask,
      want,
    };
  }, n);

// Move the level pointer the IDE reads, then let the IDE itself enter the level
// through its own _getGameInfoAndEnterStage() path (API call -> enterStage).
const setPointer = (n) =>
  fetch(`${IDE_BASE}/_local/level?gameId=${GAME}&level=${n}&userId=${encodeURIComponent(process.env.ICODE_USERID || "9000003")}`)
    .then((r) => r.json());

for (let n = FROM; n <= TO; n++) {
  const before = failedResponses.length;
  const ptr = await setPointer(n);
  if (ptr.code !== 0) throw new Error("pointer set failed: " + JSON.stringify(ptr));
  await page.evaluate((gid) => window.__stageComp._getGameInfoAndEnterStage(gid), Number(GAME));
  // wait until the header reflects the requested level (or give up and report)
  let ok = false;
  for (let t = 0; t < 40; t++) {
    await page.waitForTimeout(250);
    const st = await readState(n);
    if (st.headerLevel === n) { ok = true; break; }
  }
  // The tile map loads asynchronously; keep waiting until loadTileMap's success
  // callback has flipped _inGame (or the budget runs out).
  let maze = false;
  for (let t = 0; t < 60; t++) {
    await page.waitForTimeout(250);
    if (await page.evaluate(() => window._inGame === true)) { maze = true; break; }
  }
  await page.waitForTimeout(700); // let async bg/music loads settle
  const st = await readState(n);
  const newFails = failedResponses.slice(before);
  const pass = ok && st.canvas && st.headerLevel === n && st.inGame && !st.loadingMask && newFails.length === 0;
  rows.push({ level: n, pass, inGame: st.inGame, loadingMask: st.loadingMask, headerLevel: st.headerLevel, total: st.headerTotal, canvas: st.canvas, canvasSize: st.canvasSize, fails: newFails });
  if (SHOTS.has(n)) {
    await page.screenshot({ path: join(OUT, `level-${String(n).padStart(3, "0")}.png`) });
  }
  if (!pass || n % 10 === 0) log(`  level ${n}: ${pass ? "PASS" : "FAIL"} header=${st.headerLevel}/${st.headerTotal} inGame=${st.inGame} mask=${st.loadingMask} canvas=${st.canvasSize} fails=${newFails.length}`);
  if (!pass && newFails.length) for (const f of newFails.slice(0, 3)) log(`     ! ${f.status} ${f.url}`);
}

const summary = {
  track: `${MODE}-${GAME}`, from: FROM, to: TO,
  total: rows.length,
  passed: rows.filter((r) => r.pass).length,
  failed: rows.filter((r) => !r.pass).map((r) => ({ level: r.level, inGame: r.inGame, loadingMask: r.loadingMask, headerLevel: r.headerLevel, total: r.headerTotal, canvas: r.canvas, fails: r.fails })),
  mazeRendered: rows.filter((r) => r.inGame).length,
  distinctFailedUrls: [...new Set(failedResponses.map((f) => f.status + " " + f.url))],
};
writeFileSync(join(OUT, "sweep.json"), JSON.stringify(summary, null, 1));
log(`DONE ${summary.passed}/${summary.total} passed`);
if (summary.distinctFailedUrls.length) { log("failed urls:"); for (const u of summary.distinctFailedUrls.slice(0, 25)) log("  ", u); }
await browser.close();
process.exit(summary.failed.length ? 1 : 0);


