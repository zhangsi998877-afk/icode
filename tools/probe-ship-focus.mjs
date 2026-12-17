// Focused ship probe: compute the AirShip spine's real world AABB, crop it, and mark it.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { load, crop } from "./lib/crop-png.mjs";
import { encodePng } from "./lib/crop-png.mjs";
import fs from "node:fs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/99-ship-focus"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "船体聚焦", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(6000);

const geo = await page.evaluate(() => {
  const cc = window.cc;
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc.getComponent("MapComponent");
  const cam = cc.Camera.main;
  const canvas = cc.game.canvas;
  const toScreen = (p) => { const s = cam.getWorldToScreenPoint(p); return [s.x, canvas.height - s.y]; };
  const out = { canvas: { w: canvas.width, h: canvas.height, cw: canvas.clientWidth, ch: canvas.clientHeight }, ships: [], dev: null, flyers: [] };
  const bb = (node) => { const b = node.getBoundingBoxToWorld(); return b; };
  for (const as of m.airShips) {
    const n = as.node;
    const sk = as.spine && (as.spine.skeleton || as.spine._skeleton);
    const world = n.convertToWorldSpaceAR(cc.v2(0, 0));
    const bbw = bb(n);
    const s = { curPos: [as.curPosX, as.curPosY], curDir: as.curDir, nodePos: [n.x, n.y], world: [world.x, world.y],
      screen: toScreen(world), aabb: { x: bbw.x, y: bbw.y, w: bbw.width, h: bbw.height },
      aabbScreen: null, skelBones: sk ? sk.bones.length : 0, slots: sk ? sk.slots.map(s => s.attachment && s.attachment.name) : [] };
    // spine node child of the AirShip node
    const spNode = as.spine && as.spine.node;
    if (spNode) { const b2 = bb(spNode); s.spineAabb = { x: b2.x, y: b2.y, w: b2.width, h: b2.height }; }
    out.ships.push(s);
  }
  const q = cc.find("Canvas/dragNode/container/mapContainer/qiqiContainer");
  if (q) {
    const w = q.convertToWorldSpaceAR(cc.v2(0, 0));
    out.dev = { world: [w.x, w.y], screen: toScreen(w), nodePos: [q.x, q.y], children: q.children.map(c => ({ n: c.name, z: c.zIndex, pos: [c.x, c.y], scale: [c.scaleX, c.scaleY] })) };
  }
  for (const f of m.flyers) {
    const n = f.node; const w = n.convertToWorldSpaceAR(cc.v2(0, 0));
    out.flyers.push({ curPos: [f.curPosX, f.curPosY], world: [w.x, w.y], screen: toScreen(w), nodePos: [n.x, n.y], z: n.zIndex });
  }
  return out;
});
log(JSON.stringify(geo, null, 1));

const canvasEl = await page.$("canvas");
const shot = await canvasEl.screenshot();
fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-full.png`, shot);
const img = load(`${OUT}/${GAME}-L${LEVEL}-full.png`);
// The canvas element screenshot is in CSS pixels; the game canvas is scaled.
const sx = img.w / geo.canvas.cw, sy = img.h / geo.canvas.ch;
for (let i = 0; i < geo.ships.length; i++) {
  const s = geo.ships[i];
  const cx = s.screen[0], cy = s.screen[1];
  const X = Math.max(0, Math.round(cx * sx - 70)), Y = Math.max(0, Math.round(cy * sy - 70));
  const c = crop(img, X, Y, 140, 140, 3);
  fs.writeFileSync(`${OUT}/${GAME}-L${LEVEL}-ship${i}.png`, encodePng(c.w, c.h, c.px));
  log("ship", i, "screen", s.screen, "-> crop", X, Y);
}
await browser.close();
