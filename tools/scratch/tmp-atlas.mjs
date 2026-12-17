import fs from "node:fs"; import path from "node:path"; import {decodePng} from "./lib/png.mjs";
const root="ide-live/mirror/ide/static/game/res";
const hits=[];
function walk(d){ for(const e of fs.readdirSync(d,{withFileTypes:true})){ const p=path.join(d,e.name); if(e.isDirectory())walk(p); else if(/\.png$/i.test(e.name)){ try{ const h=fs.readFileSync(p); const b=(h.readUInt32BE(16)<<16)|h.readUInt32BE(20); if(b===2450) hits.push([p,h.readUInt32BE(16),h.length]); }catch{} } } }
walk(root);
for(const h of hits) console.log(h.join("  "));
console.log("count",hits.length);
