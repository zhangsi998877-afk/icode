import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import {decodeUuid,dash} from "./lib/spine-lib.mjs";
const l=JSON.parse(fs.readFileSync("evidence/98-install-log.json","utf8"));
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings; const byPath={}, byUuid={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); byUuid[dash(decodeUuid(tok))]=v[0]; }
const names=l.log.map(e=>{
  const m=/res\/(import|raw-assets)\/([0-9a-f]{2})\/([0-9a-f-]{36})\./.exec(e.rel);
  return m? {rel:e.rel, logical: byUuid[m[3]]||"?", ext:path.extname(e.rel)} : {rel:e.rel,logical:"?",ext:""};
});
console.log("total replaced:",names.length);
const pngs=names.filter(n=>n.ext===".png");
console.log("PNG replaced:",pngs.length);
for(const p of pngs) console.log("   ",p.logical);
console.log("\nSpriteFrame JSONs (logical names):");
console.log(names.filter(n=>n.ext===".json").map(n=>n.logical).join(", "));
