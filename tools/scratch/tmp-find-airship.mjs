import fs from "node:fs"; import path from "node:path";
const DIR="ide-live/mirror/ide/static/game/res";
// find the airship skeleton json(s)
const hits=[];
function walk(d){ for(const e of fs.readdirSync(d,{withFileTypes:true})){ const p=path.join(d,e.name);
  if(e.isDirectory()) walk(p);
  else if(/airship/i.test(e.name)) hits.push(p); } }
walk(DIR);
for(const h of hits) console.log(h.replace(/\\/g,"/"), fs.statSync(h).size);
