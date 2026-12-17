// Deep entity probe: render one level and enumerate EVERY node under the map so a
// specific on-screen object (e.g. the floating purple mass in the user's report)
// can be tied to a real engine entity instead of a guess.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = process.argv[2] || "26117712";
const LEVEL = process.argv[3] || "112";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/117-user-level"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "135" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "实体探针", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(9000);

const dump = await page.evaluate(() => {
  const cc = window.cc;
  const cam = cc.Camera.main, canvas = cc.game.canvas;
  const toScreen = (p) => { try { if (cam && typeof cam.getWorldToScreenPoint === "function") { const s = cam.getWorldToScreenPoint(p); return [Math.round(s.x), Math.round(canvas.height - s.y)]; } if (cam && typeof cam.worldToScreenPoint === "function") { const s = cam.worldToScreenPoint(p); return [Math.round(s.x), Math.round(canvas.height - s.y)]; } } catch (e) {} return null; };
  const root = cc.find("Canvas/dragNode/container/mapContainer");
  const nodes = [];
  const comps = [];
  (function walk(n, depth) {
    const w = n.convertToWorldSpaceAR(cc.v2(0, 0));
    const rec = { name: n.name, depth, active: n.active, visible: n.activeInHierarchy,
      nodePos: [Math.round(n.x * 100) / 100, Math.round(n.y * 100) / 100],
      world: [Math.round(w.x), Math.round(w.y)], screen: toScreen(w),
      scale: [Math.round(n.scaleX * 1000) / 1000, Math.round(n.scaleY * 1000) / 1000],
      z: n.zIndex, children: n.children.length };
    const sp = n.getComponent && n.getComponent(cc.Sprite);
    if (sp) { const f = sp.spriteFrame; rec.sprite = f ? { name: f.name, uuid: f.uuid, w: f.rect ? f.rect.width : null, h: f.rect ? f.rect.height : null } : null; }
    const sk = n.getComponent && n.getComponent("sp.Skeleton");
    if (sk) rec.skeleton = { uuid: sk.skeletonData ? sk.skeletonData.name : null };
    if (n.getComponent) for (const c of n._components || []) comps.push({ node: n.name, comp: c.constructor && c.constructor.name });
    nodes.push(rec);
    for (const c of n.children) walk(c, depth + 1);
  })(root, 0);
  const m = window._map;
  const ships = [], devs = [], flyers = [];
  (function walk(n) {
    for (const c of n.children) {
      if (c.getComponent && c.getComponent("AirShip")) { const w = c.convertToWorldSpaceAR(cc.v2(0, 0)); ships.push({ name: c.name, world: [Math.round(w.x), Math.round(w.y)], screen: toScreen(w), pos: [c.x, c.y], active: c.active }); }
      if (c.getComponent && c.getComponent("QiQi")) { const w = c.convertToWorldSpaceAR(cc.v2(0, 0)); devs.push({ name: c.name, world: [Math.round(w.x), Math.round(w.y)], screen: toScreen(w), pos: [c.x, c.y], active: c.active }); }
      if (c.getComponent && c.getComponent("Flyer")) { const w = c.convertToWorldSpaceAR(cc.v2(0, 0)); flyers.push({ name: c.name, world: [Math.round(w.x), Math.round(w.y)], screen: toScreen(w), pos: [c.x, c.y], active: c.active }); }
      walk(c);
    }
  })(m);
  return { canvas: { w: canvas.width, h: canvas.height, cw: canvas.clientWidth, ch: canvas.clientHeight }, nodes, comps, ships, devs, flyers, mapKeys: Object.keys(m || {}) };
});

fs.writeFileSync(path.join(OUT, `${GAME}-L${LEVEL}-entities.json`), JSON.stringify(dump, null, 1));
const canvasEl = await page.$("canvas");
const shot = await canvasEl.screenshot();
fs.writeFileSync(path.join(OUT, `${GAME}-L${LEVEL}-full.png`), shot);
log("nodes", dump.nodes.length, "ships", dump.ships.length, "devs", dump.devs.length, "flyers", dump.flyers.length);
log("ships", JSON.stringify(dump.ships));
log("devs", JSON.stringify(dump.devs));
log("flyers", JSON.stringify(dump.flyers));
await browser.close();
