// Freeze the render loop, then capture with the AirShip enabled and disabled and
// visualise exactly which pixels the spaceship contributes.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { load, crop, encodePng } from "./lib/crop-png.mjs";
import fs from "node:fs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/99-ship-focus"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "飞船像素", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(90000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(6000);

const canvasEl = await page.$("canvas");
// freeze: stop the scheduler so the starfield stops animating
await page.evaluate(() => { const cc = window.cc; cc.director.pause(); });
await page.waitForTimeout(700);
const onShot = await canvasEl.screenshot();
await page.evaluate(() => {
  const cc = window.cc;
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc.getComponent("MapComponent");
  window.__ships = m.airShips.map(a => a.node);
  window.__ships.forEach(n => n.active = false);
});
await page.waitForTimeout(700);
const offShot = await canvasEl.screenshot();
await page.evaluate(() => { const cc = window.cc; cc.director.resume(); (window.__ships||[]).forEach(n => n.active = true); });

fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-on.png`, onShot);
fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-off.png`, offShot);
const A = load(`${OUT}/${GAME}-L${LEVEL}-on.png`), B = load(`${OUT}/${GAME}-L${LEVEL}-off.png`);
let changed = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
const mark = Buffer.alloc(A.px.length);
A.px.copy(mark);
for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) {
  const i = (y * A.w + x) * 4;
  const d = Math.abs(A.px[i]-B.px[i]) + Math.abs(A.px[i+1]-B.px[i+1]) + Math.abs(A.px[i+2]-B.px[i+2]);
  if (d > 30) { changed++; mark[i]=255; mark[i+1]=0; mark[i+2]=0; mark[i+3]=255; if(x<minX)minX=x; if(x>maxX)maxX=x; if(y<minY)minY=y; if(y>maxY)maxY=y; }
  else { mark[i+3] = 90; }
}
log("changed pixels:", changed, "bbox", JSON.stringify({x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}));
fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-diff.png`, encodePng(A.w, A.h, mark));
if (maxX >= 0) {
  const X = Math.max(0, minX - 40), Y = Math.max(0, minY - 40);
  const W = Math.min(A.w - X, maxX - minX + 80), H = Math.min(A.h - Y, maxY - minY + 80);
  const c = crop(A, X, Y, W, H, 3);
  fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-diff-crop.png`, encodePng(c.w, c.h, c.px));
  const c2 = crop({ w: A.w, h: A.h, px: mark }, X, Y, W, H, 3);
  fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-diff-only.png`, encodePng(c2.w, c2.h, c2.px));
  log("crop region", X, Y, W, H);
}
await browser.close();


