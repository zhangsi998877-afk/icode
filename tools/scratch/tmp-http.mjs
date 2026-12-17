import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import {decodeUuid,dash} from "./lib/spine-lib.mjs";
const RES="ide-live/mirror/ide/static/game/res";
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings; const byPath={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){ const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
const want=["sp/airship_rd/skeleton.json","sp/airship_rd/skeleton.png","sp/airship_rd/skeleton","sp/airship_lu/skeleton.json","sp/airship_lu/skeleton.png","sp/hero_rd/skeleton.json","sp/hero_rd/skeleton.png"];
for(const key of want){
  const tok=byPath[key][0]; const d=dash(decodeUuid(tok));
  const rel=path.join("import",d.slice(0,2),d+".json").replace(/\\/g,"/");
  const rawRel=path.join("raw-assets",d.slice(0,2),d+".png").replace(/\\/g,"/");
  const urls=[`http://127.0.0.1:8081/static/game/res/${rel}`];
  // texture raw file lives beside it
  const texDir=path.join(RES,"raw-assets",d.slice(0,2));
  if(fs.existsSync(texDir)) for(const f of fs.readdirSync(texDir)) if(f.startsWith(d.slice(0,8))) urls.push(`http://127.0.0.1:8081/static/game/res/raw-assets/${d.slice(0,2)}/${f}`);
  for(const u of urls){ try{ const r=await fetch(u); const buf=Buffer.from(await r.arrayBuffer());
    console.log(String(r.status).padEnd(4), String(buf.length).padStart(8), r.headers.get("content-type"), u.split("/res/")[1]);
  }catch(e){ console.log("ERR ",u,e.message); } }
}
