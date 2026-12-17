// Is an intro VIDEO element covering the game canvas in the hung cold load?
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "dom");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
function tanOf(img) { let t = 0; for (let i = 0; i < img.width * img.height; i++) { const j = i * 4; const r = img.data[j], g = img.data[j+1], b = img.data[j+2]; if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) t++; } return t; }
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "dom", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const DOM = () => {
  const out = { videos: [], iframes: [], overlays: [], canvas: null, bodyClass: document.body.className };
  for (const v of document.querySelectorAll("video")) {
    const r = v.getBoundingClientRect();
    out.videos.push({ src: v.currentSrc || v.src, readyState: v.readyState, networkState: v.networkState, currentTime: +v.currentTime.toFixed(2), duration: v.duration, paused: v.paused, ended: v.ended, error: v.error ? v.error.code : null, w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), display: getComputedStyle(v).display, visibility: getComputedStyle(v).visibility, opacity: getComputedStyle(v).opacity, z: getComputedStyle(v).zIndex, cls: v.className, parentCls: v.parentElement ? v.parentElement.className : "" });
  }
  for (const f of document.querySelectorAll("iframe")) { const r = f.getBoundingClientRect(); out.iframes.push({ src: f.src, w: Math.round(r.width), h: Math.round(r.height) }); }
  const cv = document.querySelector("canvas"); if (cv) { const r = cv.getBoundingClientRect(); out.canvas = { w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.x), y: Math.round(r.y), cls: cv.className, id: cv.id, parentCls: cv.parentElement ? cv.parentElement.className : "" }; }
  // elements that visually cover the canvas centre
  const cx = out.canvas ? out.canvas.x + out.canvas.w / 2 : 0, cy = out.canvas ? out.canvas.y + out.canvas.h / 2 : 0;
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (r.width < 20 || r.height < 20) continue;
    if (r.left <= cx && r.right >= cx && r.top <= cy && r.bottom >= cy) {
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0) continue;
      if (el.tagName === "CANVAS") continue;
      out.overlays.push({ tag: el.tagName, cls: String(el.className).slice(0, 60), w: Math.round(r.width), h: Math.round(r.height), z: cs.zIndex, pos: cs.position, bg: cs.backgroundColor, op: cs.opacity, text: (el.innerText || "").slice(0, 40) });
    }
  }
  out.overlays = out.overlays.slice(0, 12);
  return out;
};
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const canvas = await page.$("canvas");
const cold = await page.evaluate(DOM);
log("COLD tan=" + tanOf(decodePng(await canvas.screenshot())));
log("COLD videos: " + JSON.stringify(cold.videos, null, 1));
log("COLD overlays: " + JSON.stringify(cold.overlays, null, 1));
log("COLD canvas: " + JSON.stringify(cold.canvas));
await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const c2 = await page.$("canvas");
const warm = await page.evaluate(DOM);
log("WARM tan=" + tanOf(decodePng(await c2.screenshot())));
log("WARM videos: " + JSON.stringify(warm.videos, null, 1));
log("WARM overlays: " + JSON.stringify(warm.overlays, null, 1));
fs.writeFileSync(path.join(OUT, "cold-dom.json"), JSON.stringify(cold, null, 1));
fs.writeFileSync(path.join(OUT, "warm-dom.json"), JSON.stringify(warm, null, 1));
await browser.close();
