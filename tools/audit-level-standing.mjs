// Static support audit: for every level of every catalog track, determine whether the
// Dev (ROLE_TAG_*) cell has walkable ground under it, and whether a ship/flyer carries it.
// A Dev with neither is structurally "floating in the air".
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const RES = path.join("ide-live","mirror","ide","static","game","res");
const IMP = path.join(RES,"import");
const TAGS = JSON.parse(fs.readFileSync("tools/lib/tag-constants.json","utf8"));
const WALK_LAYERS = new Set(["ground_1","ground_2","ground_50","ground_100","ground_150","ground_200","ground_250","ground_300","ground_350"]);
const ROLE = new Set([8,9,10,11]);
const SHIP = new Set([12,13,14,15,41,42,43,44]);
const FLYER = new Set([31,32,33,34,35]);

function parseStage(xml){
  const gid2tag = new Map();
  for (const ts of xml.matchAll(/<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g)){
    const base = +(/firstgid="(\d+)"/.exec(ts[1])||[0,1])[1];
    for (const m of ts[2].matchAll(/<tile\b([^>]*)>([\s\S]*?)<\/tile>/g)){
      const id = +(/id="(\d+)"/.exec(m[1])||[0,-1])[1];
      // The tag property is written both as name="tag" value="2" and as
      // name="tag" type="int" value="33". A regex that assumes "value" comes
      // right after "name" silently loses every typed tag - and the typed
      // tags are exactly the flyer tiles (31..35). That is what made two
      // levels look like they had a Dev floating over nothing, and it is
      // what led to a local "repair" that production does not have.
      let tag;
      for (const p of m[2].matchAll(/<property\b([^>]*)\/>/g)) {
        const n = /name="([^"]*)"/.exec(p[1]); const v = /value="([^"]*)"/.exec(p[1]);
        if (n && v && n[1] === "tag") { tag = +v[1]; break; }
      }
      if (id>=0 && tag !== undefined) gid2tag.set(base+id, tag);
    }
  }
  // Read the size off the <map> tag ONLY: a greedy [^>]* would otherwise match
  // tilewidth=/tileheight= and silently index every 20x20 stage as 186x138.
  const mapTag = (/<map\b[^>]*>/.exec(xml)||[""])[0];
  const mw = +(/\swidth="(\d+)"/.exec(mapTag)||[0,0])[1];
  const mh = +(/\sheight="(\d+)"/.exec(mapTag)||[0,0])[1];
  const cells = { dev:[], ship:[], flyer:[], energy:[] };
  const walk = new Uint8Array(mw*mh);
  for (const m of xml.matchAll(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g)){
    const name = ((/name="([^"]*)"/.exec(m[1])||[])[1]||"").trim();
    const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(m[2]);
    if (!d) continue;
    const arr = d[1].split(",");
    const isWalk = WALK_LAYERS.has(name);
    for (let i=0;i<arr.length;i++){
      const gid = +arr[i].trim();
      if (!gid || isNaN(gid)) continue;
      const tag = gid2tag.get(gid);
      if (tag === undefined) { if (isWalk) walk[i]=1; continue; }
      if (isWalk) walk[i]=1;
      if (ROLE.has(tag)) cells.dev.push(i);
      else if (SHIP.has(tag)) cells.ship.push(i);
      else if (FLYER.has(tag)) cells.flyer.push(i);
      else if (String(tag) === "1" || /ENERGY/.test(String(Object.keys(TAGS).find(k=>TAGS[k]===tag)||""))) cells.energy.push(i);
    }
  }
  return { w:mw, h:mh, walk, ...cells };
}

// ---- index every TiledMapAsset once ----
const CACHE = "tools/lib/stage-support-index.v2.json";
let stages;
// The index must never outlive the assets it describes: level repairs rewrite
// TiledMapAsset JSONs in place, and a stale cache would keep reporting the old
// (broken) geometry as if it were still true.
function cacheIsFresh() {
  if (!fs.existsSync(CACHE)) return false;
  const t = fs.statSync(CACHE).mtimeMs;
  for (const d of fs.readdirSync(IMP)) {
    const dir = path.join(IMP,d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      if (fs.statSync(path.join(dir,f)).mtimeMs > t) return false;
    }
  }
  return true;
}
if (cacheIsFresh()) stages = JSON.parse(fs.readFileSync(CACHE,"utf8"));
else {
  stages = {};
  for (const d of fs.readdirSync(IMP)) {
    const dir = path.join(IMP,d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      let j; try { j = JSON.parse(fs.readFileSync(path.join(dir,f),"utf8")); } catch { continue; }
      if (j.__type__ !== "cc.TiledMapAsset" || !j.tmxXmlStr) continue;
      const name = j._name;
      if (!name) continue;
      const s = parseStage(j.tmxXmlStr);
      const devInfo = s.dev.map(i => ({ x:i%s.w, y:(i/s.w)|0, ground:!!s.walk[i], ship: s.ship.includes(i), flyer: s.flyer.includes(i) }));
      stages[name] = { w:s.w, h:s.h, nDev:s.dev.length, nShip:s.ship.length, nFlyer:s.flyer.length, nEnergy:s.energy.length,
                       nWalk:s.walk.reduce((a,b)=>a+b,0), dev: devInfo };
    }
  }
  fs.writeFileSync(CACHE, JSON.stringify(stages));
}
console.log("indexed stages:", Object.keys(stages).length);

// ---- map settings.js paths ----
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings; const byPath={};
for (const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }

const catalog = JSON.parse(fs.readFileSync("app/data/catalog.json","utf8"));
const report = { totalLevels:0, totalChecked:0, floating:[], shipLevels:0, noShipNoGround:0, tracks:[] };
const seenRaw = new Set();
for (const t of catalog.tracks) {
  const cf = path.join("ide-live","gameconfig", t.gameId+".json");
  if (!fs.existsSync(cf)) { report.tracks.push({gameId:t.gameId,name:t.aliasName,levels:t.levelCount,status:"no GameConfig"}); continue; }
  const g = JSON.parse(fs.readFileSync(cf,"utf8")); const d = g.data||g;
  const sheetKey = Object.keys(d).find(k=>/SheetData$/.test(k))||Object.keys(d).find(k=>/StageData$/.test(k));
  const sheet = d[sheetKey]||{};
  let checked=0, floatingN=0, shipLvl=0, missing=0;
  for (let lv=1; lv<=t.levelCount; lv++) {
    report.totalLevels++;
    const row = sheet[String(lv)]; if (!row) { missing++; continue; }
    const raw = row.rawLevel || row.stageId || row.raw;
    seenRaw.add(raw);
    const cand = ["map/stage_"+raw+".tmx","map/Course_"+raw+".tmx"].find(c=>byPath[c]);
    if (!cand) { missing++; continue; }
    const stageName = cand.replace(/^.*\//,"").replace(/\.tmx$/,"");
    const st = stages[stageName];
    if (!st) { missing++; continue; }
    checked++; report.totalChecked++;
    if (st.nShip>0) shipLvl++;
    const bad = st.dev.filter(c => !c.ground && !c.ship && !c.flyer);
    if (bad.length) { floatingN++; report.noShipNoGround++;
      report.floating.push({ gameId:t.gameId, track:t.aliasName, level:lv, raw, stage:stageName, cells:bad, nShip:st.nShip, nWalk:st.nWalk });
    }
  }
  report.tracks.push({gameId:t.gameId,name:t.aliasName,levels:t.levelCount,sheetKey,checked,missing,floating:floatingN,shipLevels:shipLvl});
  console.log(String(t.gameId).padEnd(10),(t.aliasName||"").padEnd(14),"lv",String(t.levelCount).padStart(4),"checked",String(checked).padStart(4),"missing",String(missing).padStart(3),"FLOAT",String(floatingN).padStart(4),"shipLv",shipLvl);
}
fs.mkdirSync("evidence/100-standing-audit",{recursive:true});
fs.writeFileSync("evidence/100-standing-audit/level-support-audit.json", JSON.stringify(report,null,1));
console.log("\nTOTAL levels",report.totalLevels,"checked",report.totalChecked,"missing",report.totalLevels-report.totalChecked);
console.log("levels with a structurally FLOATING dev:",report.floating.length);
const byTrack={}; for(const f of report.floating) byTrack[f.track]=(byTrack[f.track]||0)+1;
console.log("by track:", JSON.stringify(byTrack));
