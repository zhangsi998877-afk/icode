import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import {decodeUuid,dash} from "./lib/spine-lib.mjs";
const RES="ide-live/mirror/ide/static/game/res";
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings;
const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
function load(p){ const tok=byPath[p][0]; const d=dash(decodeUuid(tok));
  const ip=path.join(RES,"import",d.slice(0,2),d+".json"); return JSON.parse(fs.readFileSync(ip,"utf8")); }
for(const key of ["sp/airship_rd/skeleton.json","sp/hero_rd/skeleton.json"]){
  const j=load(key);
  console.log("=== ",key," type",j.__type__);
  console.log("  top keys:",Object.keys(j).join(", "));
  for(const k of Object.keys(j)) if(k!=="content") console.log("   ",k,"=",JSON.stringify(j[k]).slice(0,300));
  const c=j.content;
  if(c&&typeof c==="object") console.log("  content keys:",Object.keys(c).join(","));
  if(c&&c.skeletonJson){ const sj=c.skeletonJson;
    console.log("   skeletonJson keys:",Object.keys(sj).join(","));
    console.log("   animations:",JSON.stringify(Object.keys(sj.animations||{})).slice(0,300));
    console.log("   bones:",(sj.bones||[]).map(b=>b.name).join(","));
    console.log("   slots:",(sj.slots||[]).map(b=>b.name).join(","));
    console.log("   skeleton:",JSON.stringify(sj.skeleton));
  }
  if(c&&c.atlas) console.log("   atlas:",JSON.stringify(c.atlas).slice(0,400));
}
