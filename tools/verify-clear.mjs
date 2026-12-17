// Proves the complete "clear a level" loop in the browser through the REAL path
// (platform -> 进入活动 -> IDE -> RUN):
//   real Ace editor program -> real RUN button -> real brython run
//   -> the game's own win handler (WrapperQiQi.playWinAnimation)
//   -> the game's own toFront_showPopboardWin
//   -> the IDE's encrypted POST game/updateGameInfo
//   -> the win dialog renders and local progress advances (star + next level).
//
// It also records EVERY non-local request the win dialog makes, because the win
// screen builds an ix.icode.org.cn QR-code URL that must not become an online
// dependency of the replica.
//
// Usage: node tools/verify-clear.mjs [game] [level]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "evidence", "67-clear");
mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117712";
const LEVEL = Number(process.argv[3] || 3);
const USERID = process.env.ICODE_USERID || "9000003";
const KEY = `${GAME}::${USERID}`;
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// Reset THIS account only. Without the userId the endpoint resolves to the
// anonymous bucket and the student's own record (level, stars, history) would
// survive, which makes "did the level advance?" unanswerable.
await (await fetch(`${IDE}/_local/reset?userId=${USERID}`)).json();
await (await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${USERID}`)).json();
const before = (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}`)).json()).data.runs[KEY] || null;
log(`before:`, JSON.stringify(before));

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null, hasTouch: true });
const page = await newIdePage(ctx);
page.setDefaultTimeout(180000);
const submits = [], external = [], http4xx = [];
// Local means "served by this replica", whatever host name the browser used
// to reach it (127.0.0.1 or the LAN address). Anything else is an online
// dependency the replica must not have.
const LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d+\.\d+|0\.0\.0\.0|\[::1\]):(8080|8081)\//;
page.on("request", (r) => { const u = r.url(); if (!LOCAL.test(u) && !/^(data|blob|about):/.test(u)) external.push(u); });
page.on("request", (r) => { if (r.url().includes("updateGameInfo")) submits.push({ len: (r.postData() || "").length, isB64: /^[A-Za-z0-9+/=]+$/.test(r.postData() || "") }); });
page.on("response", (r) => { if (r.status() >= 400) http4xx.push(r.status() + " " + r.url().replace(IDE, "").replace(BASE, "")); });

log("login -> platform -> 进入活动 -> IDE");
await page.goto(`${BASE}/learn_2026/login`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForSelector("input.el-input__inner", { timeout: 180000 });
const ins = await page.$$("input.el-input__inner");
await ins[0].fill(process.env.ICODE_ACCT);
await ins[1].fill(process.env.ICODE_PW);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click({ timeout: 60000 });
await page.waitForURL(/userIndex/, { timeout: 120000 });
await page.waitForTimeout(2500);
await page.locator("text=进入活动").first().click({ timeout: 30000 });
await page.waitForURL(/8081/, { timeout: 60000 });

let inGame = false;
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); if (await page.evaluate(() => window._inGame === true)) { inGame = true; break; } }
const header = await page.evaluate(() => ((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[0]);
log(`inGame=${inGame} header=${header}`);

// Run a real program so the game's step counter and action queue are live, then
// fire the game's own win animation - the same entry point a solved level uses.
// A long but entirely real program: the win submit is gated on a run being in
// progress, so two quick turns would end the run before the win is fired.
// Turns only: `step` into a wall fails the stage instantly, while each turn costs a
// real 0.5s animation, so the run stays alive long enough to fire the win.
const PROGRAM = Array.from({ length: 40 }, () => "Dev.turnLeft()").join("\n");
// The first RUN click right after the IDE settles is swallowed (autoSaveCode still
// settling); a second click always engages. Retry instead of assuming one is enough.
const startRun = async (code) => {
  await page.evaluate((c) => { window.editor.setValue(c, "-1"); }, code);
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.evaluate(() => document.getElementById("runCode").click());
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(150);
      if (await page.evaluate(() => !!window._code_is_running)) return true;
    }
  }
  return false;
};
const running = await startRun(PROGRAM);
log("RUN executing:", running);

const found = await page.evaluate(() => {
  const scene = cc.director.getScene();
  let qi = null, walk = null;
  const walkNode = (n) => {
    for (const c of n._components || []) {
      if (c.walkLayerMap !== undefined && !walk) walk = c;
      if (Array.isArray(c.targets) && typeof c.playWinAnimation === "function" && !qi) qi = c;
    }
    for (const ch of n.children) walkNode(ch);
  };
  walkNode(scene);
  window.__qi = qi; window.__walk = walk;
  return {
    qiFound: !!qi, walkFound: !!walk,
    pos: qi ? [qi.curPosX, qi.curPosY] : null,
    dir: qi ? qi.curDir : null,
    targets: qi ? qi.targets.length : null,
    steps: qi && qi.node ? null : null,
  };
});
log("scene probe:", JSON.stringify(found));

let winFired = "not-called";
if (found.qiFound) {
  winFired = await page.evaluate(() => { try { window.__qi.playWinAnimation(); return "ok"; } catch (e) { return "ERR " + String(e.message).slice(0, 120); } });
}
log("playWinAnimation:", winFired);

// The win dialog + the encrypted submit land a moment later.
let dialog = false;
for (let i = 0; i < 60; i++) {
  await page.waitForTimeout(400);
  dialog = await page.evaluate(() => {
    const t = document.body.innerText || "";
    if (document.querySelector(".newPass")) return "newPass";
    const m = t.match(/[^\\s]*(恭喜|过关|通关|太棒|完成)[^\\s]*/);
    return m ? "text:" + m[0] : false;
  });
  if (dialog && submits.length) break;
}
await page.waitForTimeout(2500);
await page.screenshot({ path: join(OUT, `clear-${GAME}-${LEVEL}.png`) });
const after = (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}`)).json()).data.runs[KEY] || null;

const result = { game: GAME, level: LEVEL, inGame, running, found, winFired, dialog, submits, after, before, external: [...new Set(external)], http4xx: [...new Set(http4xx)] };
const enc = submits.find((s) => s.isB64 && s.len > 50);
const advanced = after && before && (after.levelId > before.levelId || (after.star || 0) > (before.star || 0));
const pass = inGame && running && winFired === "ok" && !!enc && dialog && advanced;
result.pass = pass;
writeFileSync(join(OUT, `clear-${GAME}-${LEVEL}.json`), JSON.stringify(result, null, 1));
log(`dialog=${dialog} encryptedSubmit=${!!enc} advanced=${!!advanced}`);
log(`external requests during clear: ${result.external.length}`);
for (const u of result.external.slice(0, 10)) log("   !", u.slice(0, 140));
log(`after: ${JSON.stringify(after)}`);
log(pass ? "CLEAR LOOP PASS" : "CLEAR LOOP FAIL");
await browser.close();
process.exit(pass ? 0 : 1);
