// Reproduce the cold-load hang and find a page-side signal that distinguishes
// "map painted" from "stuck on the level intro".
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = process.argv[2] || "26116611";
const LEVEL = Number(process.argv[3] || 7);
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", GAME + "-L" + LEVEL);
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "hang", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;

function tanOf(img) {
  let tan = 0;
  for (let i = 0; i < img.width * img.height; i++) { const j = i * 4;
    const r = img.data[j], g = img.data[j + 1], b = img.data[j + 2];
    if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) tan++;
  }
  return tan;
}
const PAGE = () => {
  const cc = window.cc;
  const out = { scene: null, inGame: !!window._inGame, map: null, glTan: -1, glErr: "" };
  try { const sc = cc.director.getScene(); out.scene = sc ? sc.name : null; } catch (e) { out.scene = "ERR"; }
  try { const m = window._map; out.map = m ? { name: m.name, children: m.children.length } : null; } catch (e) { out.map = "ERR"; }
  // WebGL readback of the live backbuffer (works even with preserveDrawingBuffer=false
  // when executed right after the frame is drawn).
  try {
    const gl = cc.renderer && cc.renderer.gl;
    if (!gl) { out.glErr = "no gl"; }
    else {
      const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
      const buf = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let tan = 0;
      for (let i = 0; i < w * h; i++) { const j = i * 4;
        const r = buf[j], g = buf[j + 1], b = buf[j + 2];
        if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) tan++;
      }
      out.glTan = tan; out.glW = w; out.glH = h;
    }
  } catch (e) { out.glErr = e.message; }
  return out;
};

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
const series = [];
async function sample(tag) {
  const p = await page.evaluate(PAGE);
  const canvas = await page.$("canvas");
  let shotTan = -1, cov = null;
  if (canvas) { const img = decodePng(await canvas.screenshot()); shotTan = tanOf(img);
    const cnt = new Map(); for (let i = 0; i < img.width * img.height; i++) { const j = i * 4; const k = (img.data[j]>>3)+","+(img.data[j+1]>>3)+","+(img.data[j+2]>>3); cnt.set(k,(cnt.get(k)||0)+1); }
    let top = 0; for (const v of cnt.values()) if (v > top) top = v; cov = +(1 - top/(img.width*img.height)).toFixed(4); }
  const row = { tag, scene: p.scene, inGame: p.inGame, map: p.map, glTan: p.glTan, glErr: p.glErr, shotTan, cov };
  series.push(row);
  return row;
}
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + userId);
const t0 = Date.now();
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
for (let i = 0; i < 24; i++) { const r = await sample("cold t=" + (Date.now() - t0)); if (i % 4 === 0) log(JSON.stringify(r)); await page.waitForTimeout(1500); }
fs.writeFileSync(path.join(OUT, "cold-series.json"), JSON.stringify(series, null, 1));
const cold = series[series.length - 1];

await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(9000);
const warmRow = await sample("warm");
fs.writeFileSync(path.join(OUT, "warm-series.json"), JSON.stringify(series, null, 1));
log("COLD last: " + JSON.stringify(cold));
log("WARM last: " + JSON.stringify(warmRow));
await browser.close();
