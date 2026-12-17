import fs from "node:fs";
const idx=JSON.parse(fs.readFileSync("tools/lib/stage-support-index.v2.json","utf8"));
for(const n of ["stage_2341","stage_6312","stage_2224"]){ const s=idx[n]; console.log(n,"w",s.w,"h",s.h,"nDev",s.nDev,"nShip",s.nShip,"nWalk",s.nWalk,"dev",JSON.stringify(s.dev)); }
let big=0; for(const k in idx) if(idx[k].w!==20&&idx[k].w!==40) big++;
console.log("stages whose width is neither 20 nor 40:",big,"of",Object.keys(idx).length);
const r=JSON.parse(fs.readFileSync("evidence/100-standing-audit/level-support-audit.json","utf8"));
console.log("FLOATING:",JSON.stringify(r.floating,null,1));
