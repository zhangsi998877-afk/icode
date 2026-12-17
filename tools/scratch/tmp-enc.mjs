import https from "node:https";
import zlib from "node:zlib";
const HOST="111.48.71.70", SNI="ide.icode.org.cn";
function get(p,hdrs){return new Promise(r=>{const q=https.request({host:HOST,servername:SNI,path:p,headers:Object.assign({Host:SNI,"User-Agent":"Mozilla/5.0"},hdrs),rejectUnauthorized:false,timeout:60000},res=>{const c=[];res.on("data",d=>c.push(d));res.on("end",()=>r({status:res.statusCode,headers:res.headers,body:Buffer.concat(c)}))});q.on("error",e=>r({status:0,body:Buffer.from(String(e.message))}));q.end();});}
for (const p of ["/static/js/vue/2.5.11/vue.min.js","/static/game/src/project.js","/static/game/res/import/50/5002e4d3-9171-4041-a816-e69125609e8c.json"]) {
  const a = await get(p, {"Accept-Encoding":"identity"});
  const b = await get(p, {});
  console.log(p, "identity:", a.status, a.body.length, "enc="+a.headers["content-encoding"], " plain:", b.status, b.body.length, "enc="+b.headers["content-encoding"]);
}
