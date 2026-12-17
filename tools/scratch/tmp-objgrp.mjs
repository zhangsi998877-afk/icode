import fs from "node:fs"; import path from "node:path";
const IMP=path.join("ide-live","mirror","ide","static","game","res","import");
function load(name){ for(const d of fs.readdirSync(IMP)){ const dir=path.join(IMP,d); if(!fs.statSync(dir).isDirectory())continue;
  for(const f of fs.readdirSync(dir)){ if(!f.endsWith(".json"))continue; const p=path.join(dir,f);
    const t=fs.readFileSync(p,"utf8"); if(t.includes('"_name":"'+name+'"')) return JSON.parse(t).tmxXmlStr; } } }
for(const s of ["stage_6312","stage_2341"]){
  const xml=load(s);
  console.log("===",s);
  for(const g of xml.matchAll(/<objectgroup\b([^>]*)>([\s\S]*?)<\/objectgroup>/g)){
    const gname=(/name="([^"]*)"/.exec(g[1])||[])[1];
    const objs=[...g[2].matchAll(/<object\b([^>]*)>([\s\S]*?)<\/object>/g)].map(m=>{
      const nm=(/name="([^"]*)"/.exec(m[1])||[])[1];
      const props=[...m[2].matchAll(/name="([^"]*)"[^>]*value="([^"]*)"/g)].map(p=>p[1]+"="+p[2]).join(",");
      return nm+"{"+props+"}";
    });
    console.log("  group",gname,"count",objs.length,":",objs.join(" "));
  }
}
