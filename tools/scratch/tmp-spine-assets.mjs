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
for(const p of Object.keys(byPath).filter(p=>/airship|hero|qiqi/i.test(p))) {
  for(const b of byPath[p]){
    const u=dash(decodeUuid(b.tok));
    const ip=imp(u); const has=fs.existsSync(ip);
    let info={path:p,uuid:u,type:b.type,importExists:has};
    if(has){
      const j=JSON.parse(fs.readFileSync(ip,"utf8"));
      info.keys=Object.keys(j);
      info.textures=(j.textures||[]).map(x=>x.__uuid__);
      info.skeleton=(j._skeletonJson&&j._skeletonJson.skeleton)||null;
      info.bones=(j._skeletonJson&&j._skeletonJson.bones||[]).map(b=>({name:b.name,x:b.x,y:b.y,len:b.length,parent:b.parent,rotation:b.rotation}));
      info.slots=(j._skeletonJson&&j._skeletonJson.slots||[]).map(s=>({name:s.name,bone:s.bone,attachment:s.attachment,color:s.color}));
      info.animations=Object.keys((j._skeletonJson&&j._skeletonJson.animations)||{});
      info.skins=Object.keys((j._skeletonJson&&j._skeletonJson.skins)||{});
      info.textureTex=j.textures;
    }
    for(const t of (info.textures||[])){
      const tu=dash(decodeUuid(t));
      info["tex_"+t.slice(0,8)]={import:fs.existsSync(imp(tu)),rawPng:fs.existsSync(raw(tu,"png")),raw:fs.existsSync(raw(tu,"json"))||fs.existsSync(raw(tu,"atlas"))};
    }
    console.log(JSON.stringify(info,null,1));
  }
}
