import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import {decodeUuid,dash} from "./lib/spine-lib.mjs";
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings;
const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
for(const name of ["map2.png","frame3.png","map2","frame3"]){
  for(const key of Object.keys(byPath)) if(key.endsWith(name)||key.includes(name)){
    const tok=byPath[key][0]; const d=dash(decodeUuid(tok));
    const imp=path.join("ide-live","mirror","ide","static","game","res","import",d.slice(0,2),d+".json");
    const raw=path.join("ide-live","mirror","ide","static","game","res","raw-assets",d.slice(0,2),d);
    console.log(name,"->",key,"uuid",tok);
    console.log("   dashed",d,"importExists",fs.existsSync(imp));
    if(fs.existsSync(imp)){ const j=JSON.parse(fs.readFileSync(imp,"utf8")); for(const k of Object.keys(j)){const v=j[k]; console.log("     ",k,"=",typeof v==="string"&&v.length>120?v.slice(0,120)+"…":JSON.stringify(v));} }
    if(fs.existsSync(raw)) console.log("    raw:",fs.readdirSync(path.dirname(raw)).filter(f=>f.startsWith(d)));
  }
}
// direct uuid lookup for the stage textures
for(const u of ["4aqNzMNSFOx4G+iz9KjpoA","3eDmn3uepBn5TA+9pYi2XR"]){
  const d=dash(decodeUuid(u));
  console.log("uuid",u,"dashed",d);
  for(const ext of [".json",".png"]){
    for(const dir of ["import","raw-assets"]){
      const p=path.join("ide-live","mirror","ide","static","game","res",dir,d.slice(0,2),d+ext);
      if(fs.existsSync(p)) console.log("   FOUND",p, fs.statSync(p).size);
    }
  }
  const dirp=path.join("ide-live","mirror","ide","static","game","res","import",d.slice(0,2));
  if(fs.existsSync(dirp)) console.log("   import dir listing:",fs.readdirSync(dirp).filter(f=>f.startsWith(d.slice(0,8))));
}
