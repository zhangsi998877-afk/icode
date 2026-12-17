import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ROOT=process.cwd();
const RES=path.join(ROOT,"ide-live","mirror","ide","static","game","res");
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings;
const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){
  const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k];
  (byPath[v[0]]||=[]).push({key:k,type:v[1],tok});
}
const imp=(u)=>path.join(RES,"import",u.slice(0,2),u+".json");
const raw=(u,e)=>path.join(RES,"raw-assets",u.slice(0,2),u+"."+e);
const paths=Object.keys(byPath).filter(p=>/sp\//.test(p));
console.log("sp/ paths:",paths.length);
console.log(paths.join("\n"));
console.log("\n=== airship details ===");
for(const p of paths.filter(p=>/airship/i.test(p))){
  for(const b of byPath[p]){
    const u=dash(decodeUuid(b.tok));
    const ip=imp(u); const has=fs.existsSync(ip);
    const out={path:p,uuid:u,type:b.type,importExists:has};
    if(has && /json$/.test(p)){
      const j=JSON.parse(fs.readFileSync(ip,"utf8"));
      out.keys=Object.keys(j);
      out.textureNames=j.textureNames;
      out.textures=(j.textures||[]).map(x=>x.__uuid__);
      out.skeleton=(j._skeletonJson&&j._skeletonJson.skeleton)||null;
      out.bones=(j._skeletonJson&&j._skeletonJson.bones||[]).map(x=>({n:x.name,x:x.x,y:x.y,p:x.parent,len:x.length,rot:x.rotation,scale:x.scale,shear:x.shear}));
      out.slots=(j._skeletonJson&&j._skeletonJson.slots||[]).map(x=>({n:x.name,b:x.bone,a:x.attachment,c:x.color}));
      out.animations=Object.keys((j._skeletonJson&&j._skeletonJson.animations)||{});
      out.skins=JSON.stringify((j._skeletonJson&&j._skeletonJson.skins)||{}).slice(0,1200);
      out.atlasText=(j._atlasText||"").slice(0,700);
      out.native=j._native;
    }
    for(const t of (out.textures||[])){
      const tu=dash(decodeUuid(t));
      out["tex_"+t.slice(0,6)]={imp:fs.existsSync(imp(tu)),png:fs.existsSync(raw(tu,"png")),atlas:fs.existsSync(raw(tu,"atlas"))};
    }
    console.log(JSON.stringify(out,null,1));
  }
}
