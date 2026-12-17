import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import {decodeUuid,dash} from "./lib/spine-lib.mjs";
const RES="ide-live/mirror/ide/static/game/res";
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings; const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
const tok=byPath["sp/airship_rd/skeleton.json"][0]; const d=dash(decodeUuid(tok));
const j=JSON.parse(fs.readFileSync(path.join(RES,"import",d.slice(0,2),d+".json"),"utf8"));
const sj=j._skeletonJson;
console.log("animations:",Object.keys(sj.animations||{}));
console.log("slots:",(sj.slots||[]).map(s=>s.name+":"+s.attachment).join(" | "));
console.log("skins:",JSON.stringify(Object.keys(sj.skins||{})));
console.log("atlas pages/regions:"); console.log(j._atlasText.slice(0,1600));
