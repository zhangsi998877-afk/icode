// Exact ground truth: MapComponent creates one entity per cell whose tile GID
// carries a matching "tag" property, across EVERY layer. Recompute the same
// thing offline from the mirrored TMX so the runtime sweep can be checked
// against the level data instead of against a guess.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,"ide-live","mirror","ide","static","game","src","settings.js"),"utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k,v] of Object.entries(S.rawAssets.assets)) { const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push({key:k,type:v[1],tok}); }

// MapTag constants (project.js -> MapTag module)
const T = {
  AIR_SHIP: new Set([12,13,14,15]), AIR_SHIP_GREEN: new Set([41,42,43,44]),
  FLYER: new Set([31,32,33,34,35]),
  ENERGY: new Set([1,28,51,52,53,54,55,56,57,58,59,60,1200]),
  ENERGY_GREEN: new Set([45,46,61,62,63,64,65,66,67,68,69,70,81,161,162,163,164,165,166,167,168,169,170]),
  ENERGY_RED: new Set([47]),
};
const ENERGY_ALL = new Set([...T.ENERGY, ...T.ENERGY_GREEN, ...T.ENERGY_RED]);
const SHIP_ALL = new Set([...T.AIR_SHIP, ...T.AIR_SHIP_GREEN]);

const out = {};
let n = 0;
for (const [p, list] of Object.entries(byPath)) {
  const m = /^map\/stage_(\d+)\.tmx$/.exec(p); if (!m) continue;
  const raw = +m[1];
  if (out[raw]) continue;
  for (const b of list) {
    const uuid = dash(decodeUuid(b.tok));
    const ip = path.join(RES, "import", uuid.slice(0,2), uuid + ".json");
    if (!fs.existsSync(ip)) continue;
    let x; try { x = JSON.parse(fs.readFileSync(ip,"utf8")).tmxXmlStr || ""; } catch { continue; }
    // gid -> tag
    const gidTag = new Map();
    for (const ts of x.matchAll(/<tileset\b[^>]*firstgid="(\d+)"[^>]*name="([^"]+)"[\s\S]*?<\/tileset>/g)) {
      const first = +ts[1];
      for (const t of ts[0].matchAll(/<tile id="(\d+)"[\s\S]*?<property name="tag"[^>]*value="([^"]*)"/g)) {
        const gid = first + (+t[1]);
        gidTag.set(gid, t[2] === "" ? 0 : parseInt(t[2], 10));
      }
    }
    let ship = 0, flyer = 0, energy = 0;
    for (const lm of x.matchAll(/<layer\b[^>]*>[\s\S]*?<\/layer>/g)) {
      const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(lm[0]);
      if (!d) continue;
      for (const raw2 of d[1].split(",")) {
        const gid = parseInt(raw2.trim(), 10);
        if (!gid || isNaN(gid)) continue;
        const tag = gidTag.get(gid);
        if (tag === undefined) continue;
        if (SHIP_ALL.has(tag)) ship++;
        else if (T.FLYER.has(tag)) flyer++;
        else if (ENERGY_ALL.has(tag)) energy++;
      }
    }
    out[raw] = { ship, flyer, energy };
    n++;
    break;
  }
}
fs.writeFileSync(path.join(ROOT,"tools","lib","tmx-entities.json"), JSON.stringify(out));
const rows = [];
for (const gf of fs.readdirSync(path.join(ROOT,"ide-live","mirror","ide","GameConfig"))) {
  const gid = gf.replace(".json","");
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT,"ide-live","mirror","ide","GameConfig",gf),"utf8"));
  for (const [lv, d] of Object.entries(cfg.Mars_MarsSheetData || {})) {
    const t = out[d.rawLevel] || { ship: null, flyer: null, energy: null };
    rows.push({ gid, level: +lv, raw: d.rawLevel, ship: t.ship, flyer: t.flyer, energy: t.energy });
  }
}
fs.writeFileSync(path.join(ROOT,"tools","lib","level-entities.json"), JSON.stringify(rows));
console.log("maps indexed:", n, " levels:", rows.length,
  " ship>0:", rows.filter(r=>r.ship>0).length,
  " flyer>0:", rows.filter(r=>r.flyer>0).length,
  " energy>0:", rows.filter(r=>r.energy>0).length);
