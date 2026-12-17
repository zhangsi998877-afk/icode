import fs from "node:fs"; import path from "node:path";
const idx = JSON.parse(fs.readFileSync("tools/lib/stage-support-index.v2.json", "utf8"));
const rows = []; const missing = [];
for (const f of fs.readdirSync("ide-live/gameconfig")) {
  const gid = f.replace(".json", "");
  const GC = JSON.parse(fs.readFileSync(path.join("ide-live", "gameconfig", f), "utf8"));
  const GCD = GC.data || GC;
  const sheetKey = Object.keys(GCD).find(k => /SheetData$/.test(k));
  const SHEET = GCD[sheetKey] || {};
  for (const [lv, d] of Object.entries(SHEET)) {
    const raw = d.rawLevel; const st = idx["stage_" + raw];
    if (!st) { missing.push(gid + ":" + lv + " raw=" + raw); continue; }
    rows.push({ gid, level: +lv, raw, nShip: st.nShip, nDev: st.nDev, nFlyer: st.nFlyer, dev: st.dev });
  }
}
const ships = rows.filter(r => r.nShip > 0);
fs.writeFileSync("tools/lib/level-entities-all.json", JSON.stringify(rows));
fs.writeFileSync("tools/lib/ship-levels.json", JSON.stringify(ships));
const byG = {}; for (const r of ships) byG[r.gid] = (byG[r.gid] || 0) + 1;
console.log("levels total", rows.length, "| missing stage index", missing.length);
console.log("levels with ship", ships.length, "| tracks", Object.keys(byG).length);
console.log(Object.entries(byG).map(([k, v]) => k + ":" + v).join(" "));
if (missing.length) console.log("missing sample", missing.slice(0, 5));
