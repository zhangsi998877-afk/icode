// Experiment: in the cold-load hang, can the IDE re-enter the current stage
// (bridge.sendToGame stopRunAction -> reEnterCurrentStage) to recover, and what
// does the page expose for detecting the hang?
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "recover");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
function tanOf(img) { let t = 0; for (let i = 0; i < img.width * img.height; i++) { const j = i * 4; const r = img.data[j], g = img.data[j+1], b = img.data[j+2]; if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) t++; } return t; }

const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "rec", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);

const canvas = await page.$("canvas");
const before = decodePng(await canvas.screenshot());
log("before recovery: tan=" + tanOf(before));
fs.writeFileSync(path.join(OUT, "before.png"), await canvas.screenshot());

// what handles exist?
const env = await page.evaluate(() => {
  const cc = window.cc;
  const paths = {
    ccGame_gl: !!(cc.game && cc.game._gl),
    rendererKeys: cc.renderer ? Object.keys(cc.renderer).slice(0, 40) : null,
    gameKeys: cc.game ? Object.keys(cc.game).slice(0, 40) : null,
    canvasCtx: null,
  };
  try { const cv = cc.game.canvas; paths.canvasCtx = { w: cv.width, h: cv.height, hasGetContext: typeof cv.getContext === "function" }; } catch (e) { paths.canvasCtx = "ERR:" + e.message; }
  try { const c = cc.game.canvas.getContext("webgl"); paths.glRead = !!c; } catch (e) { paths.glRead = "ERR:" + e.message; }
  return paths;
});
log("env: " + JSON.stringify(env));

// recovery attempt 1: re-enter the current stage
await page.evaluate(() => { try { window.bridge.sendToGame({ method: "stopRunAction" }); } catch (e) { window.__recErr = e.message; } });
await page.waitForTimeout(9000);
let after = decodePng(await canvas.screenshot());
log("after reEnterCurrentStage: tan=" + tanOf(after) + " err=" + (await page.evaluate(() => window.__recErr || "")));
fs.writeFileSync(path.join(OUT, "after-reenter.png"), await canvas.screenshot());

if (tanOf(after) === 0) {
  await page.evaluate(() => { try { window.bridge.sendToGame({ method: "goBack" }); } catch (e) { window.__recErr2 = e.message; } });
  await page.waitForTimeout(9000);
  after = decodePng(await canvas.screenshot());
  log("after goBack: tan=" + tanOf(after));
  fs.writeFileSync(path.join(OUT, "after-goback.png"), await canvas.screenshot());
}
await browser.close();
