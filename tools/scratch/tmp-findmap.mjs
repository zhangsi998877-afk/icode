import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const RES = path.join(process.cwd(),"ide-live","mirror","ide","static","game","res");
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings;
const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){
  const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k];
  (byPath[v[0]]||=[]).push({key:k,type:v[1],tok});
}
const imp=(u)=>path.join(RES,"import",u.slice(0,2),u+".json");
const want = Object.keys(byPath).filter(p=>/^map\/stage_2224/.test(p));
console.log("paths:", want);
for(const p of want){
  for(const b of byPath[p]){
    const u=dash(decodeUuid(b.tok));
    console.log(p, "type", b.type, "uuid", u, "importExists", fs.existsSync(imp(u)));
  }
}
