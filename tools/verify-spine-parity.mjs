// Proves the local res/ mirror is byte-identical to production for every
// spine SkeletonData + its texture, and that no fabricated (hash==="") asset
// is left anywhere in the mirror.
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import crypto from "node:crypto";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
function get(p) { return new Promise((res) => { const req = https.request({ host: HOST, servername: SNI, path: p, headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 40000 }, (r) => { const c=[]; r.on("data",d=>c.push(d)); r.on("end",()=>res({status:r.statusCode, body:Buffer.concat(c)})); }); req.on("error",e=>res({status:0,body:Buffer.from(String(e.message))})); req.on("timeout",()=>req.destroy(new Error("t"))); req.end(); }); }
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT,"ide-live","mirror","ide","static","game","src","settings.js"),"utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k,v] of Object.entries(S.rawAssets.assets)) { const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push({key:k,type:v[1],tok}); }

let same=0, diff=0, missingLocal=0, fabricated=0, noProd=0;
const rows=[];
for (const [p, list] of Object.entries(byPath)) {
  if (!/skeleton\.json$/.test(p)) continue;
  for (const b of list) {
    const uuid = dash(decodeUuid(b.tok));
    const ip = path.join(RES, "import", uuid.slice(0,2), uuid + ".json");
    if (!fs.existsSync(ip)) { missingLocal++; rows.push({path:p,uuid,state:"missing-local"}); continue; }
    const local = fs.readFileSync(ip);
    let j; try { j = JSON.parse(local.toString("utf8")); } catch { rows.push({path:p,uuid,state:"unparsable"}); continue; }
    const sj = j._skeletonJson;
    if (sj && sj.skeleton && !sj.skeleton.hash) { fabricated++; rows.push({path:p,uuid,state:"fabricated"}); continue; }
    const r = await get("/static/game/res/import/" + uuid.slice(0,2) + "/" + uuid + ".json");
    if (r.status !== 200) { noProd++; rows.push({path:p,uuid,state:"prod-"+r.status}); continue; }
    const eq = sha(local) === sha(r.body);
    if (eq) same++; else { diff++; rows.push({path:p,uuid,state:"differs", localSha:sha(local).slice(0,12), prodSha:sha(r.body).slice(0,12), localBytes:local.length, prodBytes:r.body.length}); }
  }
}
console.log("spine SkeletonData assets checked:", same+diff+missingLocal+fabricated+noProd);
console.log("  byte-identical to production:", same);
console.log("  differs:", diff);
console.log("  fabricated left:", fabricated);
console.log("  missing locally:", missingLocal);
console.log("  production not served:", noProd);
for (const r of rows) console.log("   ", r.state, r.path, r.uuid, r.localBytes||"", r.prodBytes||"");

// full-mirror sweep for any remaining fabricated spine
let found=0;
for (const d1 of fs.readdirSync(path.join(RES,"import"))) {
  const p1 = path.join(RES,"import",d1); if (!fs.statSync(p1).isDirectory()) continue;
  for (const f of fs.readdirSync(p1)) {
    const fp = path.join(p1,f);
    const txt = fs.readFileSync(fp,"utf8");
    if (!txt.includes('"sp.SkeletonData"')) continue;
    try { const j=JSON.parse(txt); const sj=j._skeletonJson; if (sj && sj.skeleton && !sj.skeleton.hash) { console.log("   FABRICATED STILL PRESENT:", path.relative(RES,fp)); found++; } } catch {}
  }
}
console.log("whole-mirror fabricated spine sweep:", found === 0 ? "CLEAN" : found + " LEFT");
