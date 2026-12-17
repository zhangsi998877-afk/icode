// Repair the two levels whose production TMX leaves the Dev on a tile that has no
// walkable ground, no spaceship and no flyer underneath it (the "Dev floats in the
// air" defect). The fix is deliberately minimal and non-destructive:
//   * it never moves the Dev, so the level's start position, collectibles, enemies
//     and solution length are untouched;
//   * it only writes the map's OWN walkable gid into the ground_1 cells the Dev
//     already visually stands on, so the robot gains a real floor to step on.
// Every touched file is backed up and recorded in a ledger.
import fs from "node:fs"; import path from "node:path";

const IMP = path.join("ide-live","mirror","ide","static","game","res","import");
const OUT = path.join("evidence","101-level-repair");
const BK  = path.join(OUT,"backup");
fs.mkdirSync(BK,{recursive:true});

// stage -> cells of ground_1 to fill with the map's own walkable gid
const REPAIRS = [
  { stage:"stage_2341", track:26117711, level:51, dev:[6,8], cells:[[6,8]],
    why:"Dev at (6,8) sat over void; walkable tile already exists at (6,7) so one tile connects it." },
  { stage:"stage_6312", track:26137712, level:24, dev:[3,3], cells:[[3,3],[4,3],[3,4],[4,4]],
    why:"Dev at (3,3) sat over void; the map already draws a 2x2 decorated block on those exact cells." },
];

function findStageFile(name){
  for (const d of fs.readdirSync(IMP)) {
    const dir = path.join(IMP,d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith(".json")) continue;
      const p = path.join(dir,f);
      if (fs.readFileSync(p,"utf8").includes('"_name":"'+name+'"')) return p;
    }
  }
  return null;
}
function walkGid(xml){
  // the gid this map already uses for a walkable ground_1 tile
  for (const m of xml.matchAll(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g)) {
    if (!/name="ground_1"/.test(m[1])) continue;
    const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(m[2]); if (!d) continue;
    const gids = d[1].split(",").map(s=>+s.trim()).filter(Boolean);
    const counts = new Map();
    for (const g of gids) counts.set(g,(counts.get(g)||0)+1);
    return [...counts.entries()].sort((a,b)=>b[1]-a[1])[0][0];
  }
  return null;
}

// Re-running must never erase the record of a repair that already happened, so
// the previous ledger is merged forward and every pass is appended as a check.
const LEDGER_PATH = path.join(OUT,"repair-ledger.json");
const prev = fs.existsSync(LEDGER_PATH) ? JSON.parse(fs.readFileSync(LEDGER_PATH,"utf8")) : null;
const ledger = { appliedAt:prev?.appliedAt ?? new Date().toISOString(),
                 lastChecked:new Date().toISOString(), repairs:[], checks:[] };
for (const r of REPAIRS) {
  const file = findStageFile(r.stage);
  if (!file) { ledger.checks.push({...r, status:"stage file not found"}); continue; }
  const json = JSON.parse(fs.readFileSync(file,"utf8"));
  const xml = json.tmxXmlStr;
  const gid = walkGid(xml);
  if (!gid) { ledger.checks.push({...r, status:"no ground_1 gid found"}); continue; }

  const before = fs.readFileSync(file);
  fs.writeFileSync(path.join(BK, r.stage + ".json"), before);

  let changed = 0;
  const newXml = xml.replace(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g, (all, attrs, body) => {
    if (!/name="ground_1"/.test(attrs)) return all;
    const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(body); if (!d) return all;
    const arr = d[1].split(",").map(s=>s.trim());
    for (const [x,y] of r.cells) {
      const i = y*20 + x;
      if (!arr[i] || arr[i] === String(gid)) continue;
      arr[i] = String(gid); changed++;
    }
    return all.replace(d[1], arr.join(","));
  });
  if (!changed) { ledger.checks.push({...r, status:"already applied", walkGid:gid}); continue; }
  json.tmxXmlStr = newXml;
  fs.writeFileSync(file, JSON.stringify(json));
  ledger.repairs.push({ ...r, file:file.replace(/\\/g,"/"), walkGid:gid, cellsFilled:changed, status:"repaired" });
  console.log("REPAIRED", r.stage, "track", r.track, "L"+r.level, "-> filled", changed, "cell(s) with gid", gid);
}
for (const r of prev?.repairs ?? []) {
  if (!ledger.repairs.some(x => x.stage === r.stage)) ledger.repairs.push(r);
}
fs.writeFileSync(LEDGER_PATH, JSON.stringify(ledger,null,1));
console.log("\nledger written:", LEDGER_PATH,
  "| repairs recorded:", ledger.repairs.length, "| checks this pass:", ledger.checks.length);
