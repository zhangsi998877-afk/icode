// End-to-end: log into the local replica, click "enter game", verify the real
// IDE mirror loads from 127.0.0.1 with zero requests to any external host.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "evidence", "50-local-e2e");
const BASE = process.env.LOCAL_BASE || "http://127.0.0.1:8080";
const IDE_PORT = Number(process.env.LOCAL_IDE_PORT || 8081);
const IDE_BASE = process.env.LOCAL_IDE_BASE || ("http://127.0.0.1:" + IDE_PORT);
const ACCOUNT = process.env.ICODE_ACCT;
const PASSWORD = process.env.ICODE_PW;
const GAME = process.env.LOCAL_GAME || "26117712";
const MODE = process.env.LOCAL_MODE || "1";
mkdirSync(OUT, { recursive: true });

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const external = [];
const shots = [];

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await ctx.newPage();
page.setDefaultTimeout(180000);

page.on("request", (r) => {
  const u = r.url();
  // Only the two local origins are "internal"; the IDE runs on its own port.
  if (/^https?:\/\//.test(u) && !u.startsWith(BASE) && !u.startsWith(IDE_BASE) && !u.startsWith("data:") && !u.startsWith("blob:")) external.push(u);
});
page.on("response", async (r) => {
  const u = r.url();
  if (u.includes("/game/") || u.includes("/checkPointer/") || u.includes("/foo/getTime")) {
    log("  [api]", r.status(), u.replace(BASE, "").replace(IDE_BASE, "").slice(0, 90));
  }
});
page.on("pageerror", (e) => log("[pageerror]", String(e).slice(0, 140)));

log("1) open login page");
await page.goto(`${BASE}/learn_2026/login`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForSelector("input.el-input__inner", { timeout: 180000 });
const inputs = await page.$$("input.el-input__inner");
await inputs[0].fill(ACCOUNT);
await inputs[1].fill(PASSWORD);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click({ timeout: 60000 });
await page.waitForURL(/userIndex/, { timeout: 120000 });
log("2) logged in ->", page.url());
await page.waitForTimeout(4000);
log("   body:", (await page.evaluate(() => document.body.innerText.replace(/\s+/g, " ").slice(0, 200))));

log("3) click enter-game");
await page.locator("div.btn.startbtn", { hasText: "进入活动" }).first().click({ timeout: 60000 });
await page.waitForTimeout(2500);
log("   landed:", page.url());

log("4) wait for the IDE to paint a level");
const rendered = await waitForLevelRendered(page, 120000);
// The boot HTML overlay (#icode-html-loading) hides itself only after the Cocos stage is entered
// (build.c59ff474.js toFront_onGameLoadSuccess -> __icodeLoader.finish()). Wait for that so the
// screenshot shows the real IDE rather than the boot mask.
await page.waitForFunction(() => {
  const m = document.getElementById("icode-html-loading");
  const hidden = !m || getComputedStyle(m).display === "none" || getComputedStyle(m).opacity === "0";
  return hidden && window.__icodeLoader && window.__icodeLoader.percent >= 100;
}, { timeout: 60000 }).catch(() => {});
await page.waitForTimeout(4000);
const state = await page.evaluate(() => ({
  url: location.href,
  text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 400),
  canvas: !!document.querySelector("canvas"),
  canvasSize: (() => { const c = document.querySelector("canvas"); return c ? c.width + "x" + c.height : null; })(),
  maskHidden: (() => { const m = document.getElementById("icode-html-loading"); return !m || getComputedStyle(m).display === "none"; })(),
  loaderPercent: window.__icodeLoader ? window.__icodeLoader.percent : null,
  devtool: (window.__logbuf || []).some((l) => /DEVTOOL/i.test(l)),
  cfg: (() => { try { return Object.keys(window.__icodeState || {}).length; } catch { return -1; } })(),
})).catch((e) => ({ err: e.message.slice(0, 80) }));

log("5) rendered=" + rendered, JSON.stringify(state).slice(0, 460));
const shot = join(OUT, "ide-local-" + MODE + "-" + GAME + ".png");
await page.screenshot({ path: shot });
shots.push(shot);

log("6) external requests: " + external.length);
for (const u of [...new Set(external)].slice(0, 20)) log("   !", u.slice(0, 120));

writeFileSync(join(OUT, "result.json"), JSON.stringify({ rendered, state, external: [...new Set(external)] }, null, 1));
await browser.close();
const pass = rendered && external.length === 0 && state.maskHidden !== false;
writeFileSync(join(OUT, "result-" + MODE + "-" + GAME + ".json"), JSON.stringify({ rendered, state, external: [...new Set(external)], pass }, null, 1));
log(pass ? "PASS" : "CHECK-NEEDED");
