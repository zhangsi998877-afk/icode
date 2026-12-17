// Restore local mirror files to the exact bytes production serves.
//
// An earlier pass "repaired" two TiledMap assets locally by writing extra
// walkable tiles into the ground_1 layer, because a static check had decided
// the Dev was standing over void. Production renders the Dev standing on a
// tile, and the extra tiles changed the walkable area of the level - so the
// local level was no longer the level students practise online. This tool
// puts the production bytes back and records the change in a ledger.
//
// usage: node tools/restore-production-bytes.mjs <rel-path> [<rel-path> ...]
import fs from "node:fs"; import path from "node:path"; import https from "node:https"; import crypto from "node:crypto";

const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const MIRROR = path.join("ide-live", "mirror", "ide");
const LEDGER = path.join("evidence", "133-repair-parity", "restore-ledger.json");
fs.mkdirSync(path.dirname(LEDGER), { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

function get(urlPath) {
  return new Promise((res) => {
    const req = https.request({ host: HOST, servername: SNI, path: urlPath, method: "GET",
      headers: { Host: SNI, "User-Agent": "Mozilla/5.0", Accept: "*/*", "Accept-Encoding": "identity" },
      rejectUnauthorized: false, timeout: 45000 },
      (r) => { const c = []; r.on("data", (d) => c.push(d)); r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(c) })); });
    req.on("error", (e) => res({ status: 0, body: Buffer.from(String(e.message)) }));
    req.on("timeout", () => { req.destroy(); res({ status: 0, body: Buffer.from("timeout") }); });
    req.end();
  });
}

const ledger = fs.existsSync(LEDGER) ? JSON.parse(fs.readFileSync(LEDGER, "utf8")) : { restoredAt: new Date().toISOString(), entries: [] };
for (const rel of process.argv.slice(2)) {
  const local = path.join(MIRROR, rel.split("/").join(path.sep));
  if (!fs.existsSync(local)) { log("SKIP (not mirrored)", rel); continue; }
  const before = fs.readFileSync(local);
  const r = await get("/" + rel);
  if (r.status !== 200) { log("FAIL", rel, "status", r.status); continue; }
  if (sha(before) === sha(r.body)) { log("already identical", rel); continue; }
  const bak = path.join("evidence", "133-repair-parity", "pre-restore-backup", rel.split("/").join(path.sep));
  fs.mkdirSync(path.dirname(bak), { recursive: true });
  fs.writeFileSync(bak, before);
  fs.writeFileSync(local, r.body);
  const after = fs.readFileSync(local);
  ledger.entries.push({ rel, beforeBytes: before.length, beforeSha: sha(before), afterBytes: after.length, afterSha: sha(after), prodSha: sha(r.body), backup: bak.split("\\").join("/") });
  log("RESTORED", rel, before.length + "B ->", after.length + "B", "sha", sha(after).slice(0, 12));
}
fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 1));
log("ledger:", LEDGER, "entries:", ledger.entries.length);
