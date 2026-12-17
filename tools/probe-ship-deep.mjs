import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";
const GAME = process.argv[2] || "26117711", LEVEL = process.argv[3] || "112";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = "evidence/99-ship-focus"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11,19), ...a);
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method:"POST", headers:{"content-type":"application/x-www-form-urlencoded"}, body:"gameId="+GAME })).json()).data;
const phone = "134"+String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method:"POST", headers:{"content-type":"application/json"}, body: JSON.stringify({phone,password:"ship1234",name:"深探",grade:4,language:"python"}) });
const sid = (reg.headers.getSetCookie?reg.headers.getSetCookie():[reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
const browser = await launchIdeBrowser({ headless:true });
const ctx = await browser.newContext({ ignoreHTTPSErrors:true, viewport:{width:1680,height:1000} });
await ctx.addCookies([{name:"icode_local_sid",value:sid,domain:"127.0.0.1",path:"/"}]);
const page = await newIdePage(ctx); page.setDefaultTimeout(120000);
const net=[];
page.on("response", r => { const u=r.url(); if(/airship|qiqi|hero|sp\//i.test(u)) net.push(r.status()+" "+u.replace(/^https?:\/\//,"")); });
page.on("requestfailed", r => { const u=r.url(); if(/airship|qiqi|hero|sp\//i.test(u)) net.push("FAILED "+u.replace(/^https?:\/\//,"")+" :: "+(r.failure()||{}).errorText); });
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil:"domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const dump = await page.evaluate(() => {
  const out = { nodes: [], ships: null, devs: [], qc: null, canvas: null };
  const c = document.querySelector("canvas");
  out.canvas = { w: c.width, h: c.height, cw: c.clientWidth, ch: c.clientHeight };
  const map = window._map;
  if (!map) { out.error = "no window._map"; return out; }
  const V = (n) => (n && typeof n.x === "number" && typeof n.y === "number") ? { x:+n.x.toFixed(1), y:+n.y.toFixed(1) } : null;
  const walk = (node, depth, path) => {
    const comps = node._components || [];
    for (const c2 of comps) {
      const nm = c2.__classname__ || (c2.constructor && c2.constructor.name) || "?";
      if (/AirShip|QiQi|QiQI/i.test(nm)) {
        out.nodes.push({ path, cls: nm, name: node.name, pos: V(node.position), scale: V(node.scale),
          active: node.active, activeInHierarchy: node.activeInHierarchy, opacity: node._opacity,
          zIndex: node._localZOrder, parentZ: node.parent && node.parent._localZOrder, anchor: V(node.anchorPoint) });
        if (/AirShip/.test(nm) && !out.ships) {
          const spine = node.getComponent("sp.Skeleton");
          const sd = spine && spine.skeletonData;
          out.ships = {
            hasSpine: !!spine, anims: spine && spine.getCurrentAnimations ? spine.getCurrentAnimations().map(a=>a.name) : null,
            sdName: sd && sd.name, sdSkeleton: sd && sd.skeletonJson ? sd.skeletonJson.name : null,
            sdAtlas: sd && sd.atlas && sd.atlas.name, sdAtlasFrames: sd && sd.atlas ? sd.atlas.frames.map(f=>f.name) : null,
            sdTex: sd && sd.texture && sd.texture.name ? sd.texture.name : null,
            sdTexLoaded: sd && sd.texture ? !!sd.texture._nativeAsset : null,
            premul: spine && spine.premultipliedAlpha,
            cacheMode: spine && spine.cacheMode,
            sdSkeletonDataLen: sd && sd.skeletonJson && JSON.stringify(sd.skeletonJson).length,
          };
          const bone = sd && sd.skeletonJson && sd.skeletonJson.bones && sd.skeletonJson.bones[0];
          out.ships.firstBone = bone || null;
          const sk = sd && sd.skeletonJson;
          if (sk) { out.ships.slots = Object.keys(sk.slots||{}); out.ships.skinned = Object.keys(sk.skins||{});
            const an = sk.animations||{}; out.ships.animNames = Object.keys(an);
            const first = Object.keys(an)[0];
            if (first) out.ships.idleTimelines = Object.keys(an[first]); }
        }
      }
    }
    for (const ch of node.children) walk(ch, depth+1, path+"/"+ch.name);
  };
  walk(map, 0, "_map");
  out.mapScale = V(map.scale); out.mapPos = V(map.position);
  const qc = window.__qiqiContainer || null;
  return out;
});
log("=== NETWORK (ship/dev/spine) ===");
for (const l of net) log("  ", l);
log("=== DUMP ===");
console.log(JSON.stringify(dump, null, 1).slice(0, 8000));
await browser.close();


