import fs from "node:fs"; import path from "node:path";
const IMP="ide-live/mirror/ide/static/game/res/import";
let found=null;
for(const d of fs.readdirSync(IMP)){ const dir=path.join(IMP,d); if(!fs.statSync(dir).isDirectory())continue;
  for(const f of fs.readdirSync(dir)){ const t=fs.readFileSync(path.join(dir,f),"utf8"); if(/"_name":"stage_2224"/.test(t)) found={p:path.join(dir,f),t}; } }
if(!found){console.log("not found");process.exit(1);}
const j=JSON.parse(found.t);
console.log("file",found.p);
for(const k of Object.keys(j)) { const v=j[k]; console.log(k,"=", typeof v==="string"? (v.length>200? v.slice(0,200)+"…["+v.length+"]":v) : JSON.stringify(v).slice(0,300)); }
