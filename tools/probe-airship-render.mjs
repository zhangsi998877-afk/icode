import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import crypto from "node:crypto";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/95-render"; mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "渲染审计", grade: 4, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const bad = [], ext = [];
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
page.on("response", (r) => { const u=r.url(); if (r.status() >= 400) bad.push(r.status()+" "+u); });
page.on("pageerror", (e) => bad.push("pageerror: " + e.message));

await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(8000);

const info = await page.evaluate(() => {
  const cc = window.cc, out = {};
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc && mc.getComponent && mc.getComponent("MapComponent");
  out.map = {};
  if (m) {
    out.map.airShips = m.airShips.length;
    out.map.flyers = m.flyers.length;
    out.map.mapNodeScale = [mc.scaleX, mc.scaleY];
    out.map.mapNodePos = [Math.round(mc.x), Math.round(mc.y)];
    const as = m.airShips[0];
    if (as) {
      const n = as.node;
      out.ship = {
        name: n.name, pos: [n.x, n.y], scale: [n.scaleX, n.scaleY],
        world: (() => { const w = n.convertToWorldSpaceAR(cc.v2(0,0)); return [Math.round(w.x), Math.round(w.y)]; })(),
        parent: n.parent && n.parent.name,
        active: n.active, inHierarchy: n.activeInHierarchy, opacity: n.opacity,
        zIndex: n.zIndex,
        curPos: [as.curPosX, as.curPosY],
        curDir: as.curDir,
        spine: !!as.spine, hasData: !!(as.spine && as.spine.skeletonData),
        enabled: as.spine ? as.spine.enabled : null,
      };
      const sk = as.spine && (as.spine.skeleton || as.spine._skeleton);
      out.ship.skeletonInternal = !!sk;
      if (sk) {
        out.ship.bones = sk.bones.map(b => ({ n: b.name, wx: b.world && b.world.x, wy: b.world && b.world.y, lx: b.data && b.data.x, ly: b.data && b.data.y }));
        out.ship.slots = sk.slots.map(s => ({ n: s.name, a: s.attachment && s.attachment.name, ar: s.attachment && s.attachment.region && s.attachment.region.name }));
        out.ship.drawOrder = sk.drawOrder && sk.drawOrder.length;
        out.ship.textures = sk.textures ? sk.textures.map(t=>({n:t.name,w:t.width,h:t.height})) : null;
        
      }
      out.ship.current = as.spine && as.spine.current && as.spine.current.name;
      out.ship.animationState = as.spine && as.spine.animationState;
    }
    const q = cc.find("Canvas/dragNode/container/mapContainer/qiqiContainer");
    if (q) {
      const w = q.convertToWorldSpaceAR(cc.v2(0,0));
      out.qiqi = { pos: [q.x, q.y], world: [Math.round(w.x), Math.round(w.y)], parent: q.parent && q.parent.name, scale: [q.scaleX, q.scaleY] };
    }
    // camera
    const cam = cc.Camera && cc.Camera.main ? cc.Camera.main : null;
    if (cam) {
      out.camera = { pos: [cam.node.x, cam.node.y], scale: [cam.node.scaleX, cam.node.scaleY], w: cam.width, h: cam.height };
      const vp = cam.getWorldToScreenPoint ? cam.getWorldToScreenPoint(cc.v2(0,0)) : null;
      if (vp) out.camera.worldOriginOnScreen = [Math.round(vp.x), Math.round(vp.y)];
    }
    const canvas = cc.game.canvas;
    out.canvas = { w: canvas.width, h: canvas.height, cw: canvas.clientWidth, ch: canvas.clientHeight };
    // layer offsets
    out.layers = [];
    const tm = m.tiledMap;
    if (tm && tm.getLayers) {
      const L = tm.getLayers();
      for (let i=0;i<L.length;i++) {
        const p = L[i].getProperties ? L[i].getProperties() : null;
        out.layers.push({ name: L[i].getLayerName(), x: L[i].node.x, y: L[i].node.y, props: p ? {x:p.x,y:p.y} : null });
      }
    }
  }
  return out;
});
log(JSON.stringify(info, null, 1));

// --- pixel experiment: ship on vs ship off ---
const canvas = await page.$("canvas");
const shotOn = await canvas.screenshot();
await page.evaluate(() => {
  const cc = window.cc;
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc.getComponent("MapComponent");
  window.__ship = m.airShips[0].node;
  window.__ship.active = false;
});
await page.waitForTimeout(1200);
const shotOff = await canvas.screenshot();
await page.evaluate(() => { if (window.__ship) window.__ship.active = true; });
await page.waitForTimeout(800);
const shotOn2 = await canvas.screenshot();
const h = (b) => crypto.createHash("sha256").update(b).digest("hex").slice(0, 16);
log("on1", h(shotOn), shotOn.length, " off", h(shotOff), shotOff.length, " on2", h(shotOn2), shotOn2.length);
log("ship renders pixels:", h(shotOn) !== h(shotOff));
writeFileSync(`${OUT}/${GAME}-L${LEVEL}-on.png`, shotOn);
writeFileSync(`${OUT}/${GAME}-L${LEVEL}-off.png`, shotOff);
writeFileSync(`${OUT}/info.json`, JSON.stringify({info, bad}, null, 1));
await browser.close();

