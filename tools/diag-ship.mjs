import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { writeFileSync, mkdirSync } from "node:fs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/93-ship"; mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
log("track", GAME, gi.gameName, "maxLevel", gi.maxLevel, "gameMode", gi.gameMode);

const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "飞船审计", grade: 4, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const bad = [], ext = [];
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
page.on("response", (r) => { const u=r.url(); if (r.status() >= 400) bad.push(r.status()+" "+u); if (/^https?:\/\//.test(u) && !/127\.0\.0\.1|localhost/.test(u)) ext.push(u.split("?")[0]); });
page.on("pageerror", (e) => bad.push("pageerror: " + e.message));

await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(9000);

const state = await page.evaluate(() => {
  const out = { nodes: [], spines: [] };
  const cc = window.cc;
  if (!cc) return { noCc: true };
  const scene = cc.director.getScene();
  const compsOf = (n) => (n._components || n.components || []).map(c => (c && c.constructor && c.constructor.name) || (c && c.__type__) || "?").join(",");
  const walk = (node, path) => {
    for (const ch of (node.children || [])) {
      const p = path + "/" + ch.name;
      if (/AirShip|AIRSHIP|FLYER|qiqi|QiQi|TileMap/i.test(ch.name || "")) {
        out.nodes.push({ path: p, comps: compsOf(ch), active: ch.active, pos: [Math.round(ch.x), Math.round(ch.y)] });
      }
      for (const c of (ch._components || [])) {
        if (c && "skeletonData" in c) {
          const sd = c.skeletonData;
          const sj = sd && sd.skeletonJson;
          out.spines.push({ node: p, hasData: !!sd,
            spineVersion: sj && sj.skeleton && sj.skeleton.spine,
            hash: sj && sj.skeleton && sj.skeleton.hash,
            bones: sj && sj.bones ? sj.bones.length : null,
            slots: sj && sj.slots ? sj.slots.length : null,
            anims: sj && sj.animations ? Object.keys(sj.animations) : null,
            skins: sj && sj.skins ? Object.keys(sj.skins) : null,
            textureNames: sd && sd.textureNames,
            current: c.current && c.current.name,
            cacheSize: c.skeleton ? c.skeleton.bones.length : null });
        }
      }
      walk(ch, p);
    }
  };
  walk(scene, "");
  // MapComponent
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc && mc.getComponent && mc.getComponent("MapComponent");
  out.map = m ? { airShips: m.airShips.length, flyers: m.flyers.length, energys: m.energys.length, solars: m.solars.length,
    airShipNodes: m.airShips.map(a => ({ name: a.node.name, comps: compsOf(a.node), hasSpine: !!a.spine, hasData: !!(a.spine && a.spine.skeletonData), active: a.node.active, visible: a.node.activeInHierarchy, scaleX: a.node.scaleX })),
    flyerNodes: m.flyers.map(f => ({ name: f.node.name, comps: compsOf(f.node), hasData: !!(f.spine && f.spine.skeletonData) })) } : "no MapComponent";
  const d = window.bridge && window.bridge.getCurrentLevelData ? window.bridge.getCurrentLevelData() : null;
  out.level = d ? { levelid: d.levelid, rawLevel: d.rawLevel, bgImg: d.bgImg } : null;
  out.logbuf = (window.__logbuf || []).slice(-500);
  return out;
});
writeFileSync(`${OUT}/${GAME}-L${LEVEL}-state.json`, JSON.stringify({ state, bad, ext }, null, 1));
log("level:", JSON.stringify(state.level));
log("map:", JSON.stringify(state.map && state.map.airShips !== undefined ? { airShips: state.map.airShips, flyers: state.map.flyers, energys: state.map.energys, solars: state.map.solars } : state.map));
log("airShipNodes:", JSON.stringify(state.map && state.map.airShipNodes));
log("spines:");
for (const s of (state.spines||[])) log("  ", JSON.stringify(s));
log("failed requests:", bad.length); bad.slice(0,20).forEach(b=>log("   ", b));
log("logbuf interesting:");
for (const l of (state.logbuf||[])) if (/error|fail|spine|skeleton|airship|ship|qiqi|load|not found/i.test(l)) log("   ", l.slice(0,240));
await page.screenshot({ path: `${OUT}/${GAME}-L${LEVEL}.png` });
await browser.close();
