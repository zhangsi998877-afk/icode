// Is the hang simply "the IDE paused the Cocos director before the map was drawn"?
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "paused");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
function tanOf(img) { let t = 0; for (let i = 0; i < img.width * img.height; i++) { const j = i * 4; const r = img.data[j], g = img.data[j+1], b = img.data[j+2]; if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) t++; } return t; }
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "pz", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const ST = () => {
  const cc = window.cc;
  let paused = null, frame = null, err = null;
  try { paused = cc.director.getPaused ? cc.director.getPaused() : (cc.director._paused !== undefined ? cc.director._paused : "n/a"); } catch (e) { err = "p:" + e.message; }
  try { frame = cc.game.frame; } catch (e) { err = (err || "") + " f:" + e.message; }
  const m = window._map;
  return { paused, frame, inGame: !!window._inGame, mapChildren: m ? m.children.length : null, err };
};
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
const canvas = await page.$("canvas");
for (let i = 0; i < 6; i++) {
  const st = await page.evaluate(ST);
  const img = decodePng(await canvas.screenshot());
  log("cold " + i + ": " + JSON.stringify(st) + " tan=" + tanOf(img));
  await page.waitForTimeout(1800);
}
// try to force one rendered frame
const forced = await page.evaluate(() => {
  const cc = window.cc; const out = {};
  try { out.pausedBefore = cc.director.getPaused(); cc.director.resume(); cc.director.step(1 / 60); out.pausedAfter = cc.director.getPaused(); } catch (e) { out.err = e.message; }
  return out;
});
log("forced: " + JSON.stringify(forced));
await page.waitForTimeout(1200);
const after = decodePng(await canvas.screenshot());
log("after forced step: tan=" + tanOf(after));
fs.writeFileSync(path.join(OUT, "after-step.png"), await canvas.screenshot());
await browser.close();
