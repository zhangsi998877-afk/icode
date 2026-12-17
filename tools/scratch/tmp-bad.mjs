import https from "node:https";
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
function get(p) { return new Promise((res) => { const req = https.request({ host: HOST, servername: SNI, path: p, headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 30000 }, (r) => { const c=[]; r.on("data",d=>c.push(d)); r.on("end",()=>res({status:r.statusCode, body:Buffer.concat(c)})); }); req.on("error",e=>res({status:0,body:Buffer.from(String(e.message))})); req.end(); }); }
for (const [label, uuid] of [
  ["freepower161", "8668158f-9a1b-4041-9d91-56152974587e"],
  ["freepower2",   "fc13eccd-2837-4588-a92b-ca37d3f26326"],
  ["power591",     "d1df5d6b-0c20-4759-be99-b969f4245035"],
  ["skeleton",     "8e1efe29-f80f-4810-bc5b-98f5aa67140f"],
]) {
  const r = await get("/static/game/res/import/" + uuid.slice(0,2) + "/" + uuid + ".json");
  console.log("=== " + label, r.status, "bytes", r.body.length);
  const t = r.body.toString("utf8");
  console.log("   head:", t.slice(0, 400).replace(/\s+/g," "));
}
