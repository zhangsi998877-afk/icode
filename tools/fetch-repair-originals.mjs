// Re-fetch the pristine production bytes for the two repaired TiledMapAssets so the
// repair diff can be proven against the real origin instead of a local snapshot.
import fs from "node:fs"; import https from "node:https"; import crypto from "node:crypto";
const HOST="111.48.71.70", SNI="ide.icode.org.cn";
const OUT="evidence/101-level-repair/production-original";
fs.mkdirSync(OUT,{recursive:true});
const FILES=[
 ["stage_2341","/static/game/res/import/4f/4fb62a97-c838-45cb-a4ec-b0b5f436da69.json"],
 ["stage_6312","/static/game/res/import/99/99f61338-3e6c-43a4-b44f-6d1a80e7f392.json"],
];
function get(p){ return new Promise(res=>{
  const req=https.request({host:HOST,servername:SNI,path:p,headers:{Host:SNI,"User-Agent":"Mozilla/5.0","Accept-Encoding":"identity"},rejectUnauthorized:false,timeout:60000},r=>{
    const c=[]; r.on("data",d=>c.push(d)); r.on("end",()=>res({status:r.statusCode,body:Buffer.concat(c)}));});
  req.on("error",e=>res({status:0,body:Buffer.from(String(e.message))})); req.on("timeout",()=>req.destroy(new Error("timeout"))); req.end(); }); }
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
for(const [stage,p] of FILES){
  const r=await get(p);
  if(r.status!==200){ console.log("FAIL",stage,r.status); continue; }
  fs.writeFileSync(`${OUT}/${stage}.production.json`, r.body);
  console.log("fetched",stage,"status",r.status,"bytes",r.body.length,"sha",sha(r.body).slice(0,16));
}
