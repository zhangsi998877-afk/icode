import fs from "node:fs"; import path from "node:path";
const IMP=path.join("ide-live","mirror","ide","static","game","res","import");
for(const want of ["stage_2341","stage_6312"]){
  let hit=null;
  for(const d of fs.readdirSync(IMP)){ const dir=path.join(IMP,d); if(!fs.statSync(dir).isDirectory())continue;
    for(const f of fs.readdirSync(dir)){ if(!f.endsWith(".json"))continue; const p=path.join(dir,f);
      const t=fs.readFileSync(p,"utf8"); if(t.includes('"_name":"'+want+'"')) hit={p,j:JSON.parse(t)}; } }
  if(!hit){console.log(want,"NOT FOUND");continue;}
  const xml=hit.j.tmxXmlStr;
  console.log("===",want,"file",hit.p.replace(/\\/g,"/"));
  console.log("  map attrs:", (/<map\b[^>]*>/.exec(xml)||[""])[0].slice(0,220));
  const layers=[...xml.matchAll(/<layer\b([^>]*)>/g)].map(m=>((/name="([^"]*)"/.exec(m[1])||[])[1])+"["+((/width="(\d+)"/.exec(m[1])||[0,""])[1])+"x"+((/height="(\d+)"/.exec(m[1])||[0,""])[1])+"]");
  console.log("  layers:",layers.join(" | "));
  const tags=[...xml.matchAll(/<tile\b([^>]*)>/g)].length;
  console.log("  tile defs:",tags, " has objectgroup:", /<objectgroup/.test(xml));
}
