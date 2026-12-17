// Audit: do all 120 levels x 6 tracks reference assets that are actually present in the mirror?
// GameConfig carries per-level bgImg / musicFile and shared res/import + tips; a level that points
// at an asset we never mirrored would 404 (or silently fail) offline.
import fs from "node:fs";
import path from "node:path";
const GC = path.join(process.cwd(), "ide-live", "gameconfig");
const MIRROR = path.join(process.cwd(), "ide-live", "mirror", "ide");
const mirrorFiles = new Set();
(function walk(d){ for (const e of fs.readdirSync(d,{withFileTypes:true})) { const p=path.join(d,e.name); if(e.isDirectory()) walk(p); else mirrorFiles.add(path.relative(MIRROR,p).replace(/\\/g,"/")); } })(MIRROR);

let totalProblems = 0;
for (const f of fs.readdirSync(GC).filter(x=>x.endsWith(".json")).sort()) {
  const cfg = JSON.parse(fs.readFileSync(path.join(GC,f),"utf8"));
  const sheet = cfg.Mars_MarsSheetData || {};
  const ids = Object.keys(sheet).map(Number).sort((a,b)=>a-b);
  const missing = new Set(); const bgSet = new Set(); const musSet = new Set();
  for (const id of ids) {
    const lv = sheet[id] || {};
    if (lv.bgImg) bgSet.add(lv.bgImg);
    if (lv.musicFile) musSet.add(lv.musicFile);
  }
  // resolve a referenced res path against the mirror (cocos uuid layout)
  const missingRes = [];
  for (const r of [...bgSet, ...musSet]) {
    const norm = String(r).replace(/^\.\//,"").replace(/^\//,"");
    if (mirrorFiles.has(norm)) continue;
    // cocos res are often stored under static/game/res/raw-assets/<xx>/<uuid>.<ext>
    const base = norm.split("/").pop().split(".")[0];
    const hit = [...mirrorFiles].some(mf => mf.includes(base));
    if (!hit) missingRes.push(r);
  }
  const ok = missingRes.length === 0;
  if (!ok) totalProblems++;
  console.log(`${ok?"OK  ":"MISS"} ${f}  levels=${ids.length}(${ids[0]}..${ids[ids.length-1]})  bg=${bgSet.size} music=${musSet.size}  missingRes=${missingRes.length}`);
  if (!ok) missingRes.slice(0,8).forEach(m=>console.log("      missing:", m));
}
console.log(totalProblems===0 ? "\nALL gameconfigs asset-complete in mirror" : `\n${totalProblems} gameconfig(s) reference unmirrored assets`);
