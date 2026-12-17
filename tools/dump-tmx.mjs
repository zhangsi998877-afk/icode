import fs from "node:fs"; import path from "node:path";
const IMP=path.join("ide-live","mirror","ide","static","game","res","import");
const want=process.argv[2];
let hit=null;
for(const d of fs.readdirSync(IMP)){ const dir=path.join(IMP,d); if(!fs.statSync(dir).isDirectory())continue;
  for(const f of fs.readdirSync(dir)){ if(!f.endsWith(".json"))continue; const p=path.join(dir,f);
    const t=fs.readFileSync(p,"utf8"); if(t.includes('"_name":"'+want+'"')) hit=JSON.parse(t); } }
if(!hit){console.log("not found");process.exit(1);}
const xml=hit.tmxXmlStr;
const TAGS=JSON.parse(fs.readFileSync("tools/lib/tag-constants.json","utf8"));
const T=Object.fromEntries(Object.entries(TAGS).map(([k,v])=>[v,k]));
const gid2tag=new Map();
for(const ts of xml.matchAll(/<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g)){
  const base=+(/firstgid="(\d+)"/.exec(ts[1])||[0,1])[1];
  for(const m of ts[2].matchAll(/<tile\b([^>]*)>([\s\S]*?)<\/tile>/g)){
    const id=+(/id="(\d+)"/.exec(m[1])||[0,-1])[1];
    const tag=/name="tag"\s+value="(-?\d+)"/.exec(m[2]);
    if(id>=0&&tag) gid2tag.set(base+id,+tag[1]);
  }
}
console.log("tilesets:",[...xml.matchAll(/<tileset\b([^>]*)>/g)].map(m=>(/name="([^"]*)"/.exec(m[1])||[])[1]+" firstgid="+(/firstgid="(\d+)"/.exec(m[1])||[])[1]+" count="+(/tilecount="(\d+)"/.exec(m[1])||[])[1]).join(" | "));
console.log("untagged gids used:",[...new Set([...xml.matchAll(/<data[^>]*>([\s\S]*?)<\/data>/g)].flatMap(m=>m[1].split(",").map(s=>+s.trim())).filter(g=>g&&gid2tag.get(g)===undefined))].slice(0,20));
const W=20;
for(const m of xml.matchAll(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g)){
  const name=(/name="([^"]*)"/.exec(m[1])||[])[1];
  const d=/<data[^>]*>([\s\S]*?)<\/data>/.exec(m[2]); if(!d) continue;
  const g=d[1].split(",").map(s=>+s.trim());
  let nz=0; for(const v of g) if(v) nz++;
  console.log("### "+name+"  (non-empty cells: "+nz+")");
  if(!nz) continue;
  for(let y=0;y<20;y++){ let row="";
    for(let x=0;x<20;x++){ const gid=g[y*W+x]; if(!gid){row+="    .";continue;}
      const tag=gid2tag.get(gid);
      row += " " + (tag!==undefined?String(tag):("G"+gid)).padStart(3); }
    console.log(String(y).padStart(2)+row); }
  console.log("");
}
const og=/<objectgroup\b([^>]*)>([\s\S]*?)<\/objectgroup>/.exec(xml);
if(og) console.log("OBJECTGROUP:",(og[0]||"").slice(0,600));
