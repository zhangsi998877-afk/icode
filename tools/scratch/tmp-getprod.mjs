import fs from "node:fs";
import https from "node:https";
import path from "node:path";
const HOST="111.48.71.70", SNI="ide.icode.org.cn";
function get(p){return new Promise(r=>{const q=https.request({host:HOST,servername:SNI,path:p,headers:{Host:SNI,"User-Agent":"Mozilla/5.0"},rejectUnauthorized:false,timeout:60000},res=>{const c=[];res.on("data",d=>c.push(d));res.on("end",()=>r({status:res.statusCode,body:Buffer.concat(c)}))});q.on("error",e=>r({status:0,body:Buffer.from(String(e.message))}));q.on("timeout",()=>q.destroy(new Error("t")));q.end();});}
const files=process.argv.slice(2);
fs.mkdirSync("evidence/97-mirror-parity/prod",{recursive:true});
for(const f of files){
  const r=await get("/"+f);
  const out=path.join("evidence/97-mirror-parity/prod", f.replace(/\//g,"__"));
  fs.writeFileSync(out, r.body);
  console.log(f, "->", r.status, r.body.length, "bytes  saved", out);
}
