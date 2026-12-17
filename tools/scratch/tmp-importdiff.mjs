import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import https from "node:https";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ROOT=process.cwd();
const RES=path.join(ROOT,"ide-live","mirror","ide","static","game","res");
const HOST="111.48.71.70", SNI="ide.icode.org.cn";
function get(p){return new Promise(r=>{const q=https.request({host:HOST,servername:SNI,path:p,headers:{Host:SNI,"User-Agent":"Mozilla/5.0"},rejectUnauthorized:false,timeout:60000},res=>{const c=[];res.on("data",d=>c.push(d));res.on("end",()=>r({status:res.statusCode,body:Buffer.concat(c)}))});q.on("error",e=>r({status:0,body:Buffer.from(String(e.message))}));q.end();});}
const ctx={window:{}}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8"),ctx);
const S=ctx.window._CCSettings;
const byUuid={};
for(const [k,v] of Object.entries(S.rawAssets.assets)){
  const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k];
  const u=dash(decodeUuid(tok));
  (byUuid[u] ||= []).push({path:v[0],type:v[1]});
}
const report=JSON.parse(fs.readFileSync("evidence/97-mirror-parity/mirror-parity.json","utf8"));
const diffs=report.diffFiles.filter(f=>f.includes("/res/import/"));
const out=[];
for(const f of diffs){
  const uuid=f.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.json/)[1];
  const local=JSON.parse(fs.readFileSync(path.join(ROOT,"ide-live","mirror","ide",f),"utf8"));
  const r=await get("/"+f);
  const prod=JSON.parse(r.body.toString("utf8"));
  const paths=(byUuid[uuid]||[]).map(x=>x.path);
  out.push({file:f, uuid, paths, local, prod});
  console.log("== "+f.split("/").pop()+"  paths="+JSON.stringify(paths));
  console.log("   local:", JSON.stringify(local).slice(0,300));
  console.log("   prod :", JSON.stringify(prod).slice(0,300));
}
fs.writeFileSync("evidence/97-mirror-parity/import-diffs.json", JSON.stringify(out,null,1));

