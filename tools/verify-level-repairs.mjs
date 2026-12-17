// Independently verify the level repairs: diff each backed-up original TMX against the
// file now on disk, list EXACTLY which cells changed, and re-check that the Dev now
// stands on something. Nothing here trusts the repair tool's own bookkeeping.
import fs from "node:fs"; import path from "node:path";

const IMP = path.join("ide-live","mirror","ide","static","game","res","import");
const BK  = path.join("evidence","101-level-repair","backup");
const WALK = new Set(["ground_1","ground_2","ground_50","ground_100","ground_150","ground_200","ground_250","ground_300","ground_350"]);
const ROLE = new Set([8,9,10,11]);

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
function gid2tag(xml){
  const m = new Map();
  for (const ts of xml.matchAll(/<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g)) {
    const base = +(/firstgid="(\d+)"/.exec(ts[1])||[0,1])[1];
    for (const t of ts[2].matchAll(/<tile\b([^>]*)>([\s\S]*?)<\/tile>/g)) {
      const id = +(/id="(\d+)"/.exec(t[1])||[0,-1])[1];
      const tag = /name="tag"\s+value="(-?\d+)"/.exec(t[2]);
      if (id>=0 && tag) m.set(base+id, +tag[1]);
    }
  }
  return m;
}
function layers(xml){
  const out = {};
  for (const m of xml.matchAll(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g)) {
    const name = (/name="([^"]*)"/.exec(m[1])||[])[1];
    const d = /<data[^>]*>([\s\S]*?)<\/data>/.exec(m[2]);
    if (d) out[name] = d[1].split(",").map(s=>+s.trim());
  }
  return out;
}

const report = { verifiedAt:new Date().toISOString(), repairs:[] };
let allOk = true;
for (const bak of fs.readdirSync(BK).filter(f=>f.endsWith(".json")).sort()) {
  const stage = bak.replace(/\.json$/,"");
  const now = findStageFile(stage);
  const rec = { stage, file: now ? now.replace(/\\/g,"/") : null, cells:[], ok:false };
  if (!now) { rec.error="stage file missing on disk"; report.repairs.push(rec); allOk=false; continue; }

  const before = JSON.parse(fs.readFileSync(path.join(BK,bak),"utf8")).tmxXmlStr;
  const after  = JSON.parse(fs.readFileSync(now,"utf8")).tmxXmlStr;
  const gb = gid2tag(before), ga = gid2tag(after);
  const lb = layers(before), la = layers(after);

  for (const name of new Set([...Object.keys(lb), ...Object.keys(la)])) {
    const a = lb[name]||[], b = la[name]||[];
    for (let i=0;i<Math.max(a.length,b.length);i++)
      if ((a[i]||0) !== (b[i]||0)) rec.cells.push({ layer:name, index:i, x:i%20, y:(i/20)|0, before:a[i]||0, after:b[i]||0,
        tagAfter: ga.get(b[i]) ?? null });
  }
  // every change must be "empty -> this map's own walkable tile"
  rec.onlyFillsWalkable = rec.cells.every(c =>
    WALK.has(c.layer) && c.before === 0 && c.after !== 0);
  rec.onlyAdds = rec.cells.every(c => c.before === 0);

  // re-check the Dev now has support
  const dev = la.dev ? la.dev.map((g,i)=>({i,x:i%20,y:(i/20)|0,g})).filter(d=>ROLE.has(gb.get(d.g)??ga.get(d.g))) : [];
  rec.devCells = dev.map(d=>{
    let supported=false, by=[];
    for (const [name,arr] of Object.entries(la)) {
      const g = arr[d.i]; if (!g) continue;
      if (WALK.has(name)) { supported=true; by.push("ground:"+name); }
    }
    for (const [name,arr] of Object.entries(la)) {
      const g = arr[d.i]; if (!g) continue;
      const t = ga.get(g);
      if (t===12||t===13||t===14||t===15||t===41||t===42||t===43||t===44) { supported=true; by.push("airship:"+name); }
    }
    return { x:d.x, y:d.y, supported, by };
  });
  rec.ok = rec.onlyFillsWalkable && rec.onlyAdds && rec.devCells.length>0 && rec.devCells.every(d=>d.supported);
  if (!rec.ok) allOk = false;
  report.repairs.push(rec);
}
fs.writeFileSync("evidence/101-level-repair/repair-verification.json", JSON.stringify(report,null,1));
for (const r of report.repairs) {
  console.log((r.ok?"PASS ":"FAIL "), r.stage, "| cells changed:", r.cells.length,
    r.cells.map(c=>`${c.layer}(${c.x},${c.y}) ${c.before}->${c.after}`).join(" "),
    "| dev:", JSON.stringify(r.devCells));
}
console.log("\nREPAIR VERIFICATION:", allOk ? "ALL PASS" : "FAILURES PRESENT");
process.exit(allOk?0:1);
