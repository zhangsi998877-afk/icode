import fs from "node:fs";
import https from "node:https";
import zlib from "node:zlib";
const HOST="111.48.71.70", SNI="ide.icode.org.cn";
function get(p){return new Promise(r=>{const q=https.request({host:HOST,servername:SNI,path:p,headers:{Host:SNI,"User-Agent":"Mozilla/5.0"},rejectUnauthorized:false,timeout:60000},res=>{const c=[];res.on("data",d=>c.push(d));res.on("end",()=>r({status:res.statusCode,headers:res.headers,body:Buffer.concat(c)}))});q.on("error",e=>r({status:0,body:Buffer.from(String(e.message))}));q.end();});}
const r=await get("/index.html");
const body=r.headers["content-encoding"]==="gzip"?zlib.gunzipSync(r.body):r.body;
fs.writeFileSync("evidence/97-mirror-parity/prod/index.html", body);
const local=fs.readFileSync("ide-live/mirror/ide/index.html","utf8");
const prod=body.toString("utf8");
console.log("local",local.length,"prod",prod.length);
import {diffLines} from "node:util";
// simple line diff
const a=local.split("\n"), b=prod.split("\n");
let shown=0;
for(let i=0,j=0;i<a.length||j<b.length;){
  if(a[i]===b[j]){i++;j++;continue;}
  console.log("  local["+i+"]: "+(a[i]||"").slice(0,160));
  console.log("  prod ["+j+"]: "+(b[j]||"").slice(0,160));
  i++;j++;shown++; if(shown>25) break;
}
