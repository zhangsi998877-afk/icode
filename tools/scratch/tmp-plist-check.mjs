import fs from "node:fs"; import path from "node:path"; import https from "node:https";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const get = (p) => new Promise((res) => { const q = https.request({ host: HOST, servername: SNI, path: p, headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 30000 }, (s) => { const c = []; s.on("data", d => c.push(d)); s.on("end", () => res({ status: s.statusCode, body: Buffer.concat(c) })); }); q.on("error", () => res({ status: 0, body: Buffer.alloc(0) })); q.end(); });
const RES = "ide-live/mirror/ide/static/game/res";
for (const [p, u] of [["map/mapAtlas.plist","a49ef622-c8be-4623-8c84-23122c1ed93b"],["ui/barAtlas.plist","10458898-7e55-4d4a-b7b9-07473c664b36"],["ui/uiAtlas.plist","3a60192d-f8e5-4846-87de-6124f734e72d"],["ui/icons/uiIconsAtlas.plist","767050fd-379c-4815-b218-f9b342b9eda7"],["ui/btn/btnAtlas.plist","9ec21a5c-7005-4e33-bbf1-9c6019f8adcd"]]) {
  for (const rel of ["import/" + u.slice(0,2) + "/" + u + ".json", "raw-assets/" + u.slice(0,2) + "/" + u + ".plist"]) {
    const r = await get("/static/game/res/" + rel);
    const local = path.join(RES, rel);
    console.log(p.padEnd(26), rel.split("/").pop().slice(0,8), "prod=" + r.status, "len=" + r.body.length, "local=" + (fs.existsSync(local) ? fs.statSync(local).size : "ABSENT"));
  }
}