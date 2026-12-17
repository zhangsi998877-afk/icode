import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import {decodeUuid,dash} from "./lib/spine-lib.mjs";
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings;
const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
for(const key of Object.keys(byPath).sort()) if(/airship|qiqi|hero/i.test(key)){
  for(const tok of byPath[key]){ const d=dash(decodeUuid(tok));
    const imp=path.join("ide-live","mirror","ide","static","game","res","import",d.slice(0,2),d+".json");
    if(fs.existsSync(imp)){ const j=JSON.parse(fs.readFileSync(imp,"utf8"));
      let extra="";
      if(j.content&&typeof j.content==="object"){ extra=" keys="+Object.keys(j.content).join(",")+" anims="+JSON.stringify(Object.keys(j.content.animations||{})).slice(0,120)+" bones="+((j.content.bones||[]).length); }
      console.log(key,"|",j.__type__,"|",j._name||"",extra);
    } else console.log(key,"| (no import json)",tok);
  }
}
