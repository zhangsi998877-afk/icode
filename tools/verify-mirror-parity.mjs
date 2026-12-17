// Full byte-parity audit: every mirrored IDE file vs the production origin.
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import crypto from "node:crypto";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIRROR = path.join(ROOT, "ide-live", "mirror", "ide");
const GAMECONFIG = path.join(ROOT, "ide-live", "gameconfig");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const CONC = Number(process.env.PARITY_CONC || 12);
const OUT = path.join(ROOT, "evidence", "97-mirror-parity");
fs.mkdirSync(OUT, { recursive: true });

function get(urlPath) {
  return new Promise((res) => {
    const req = https.request({ host: HOST, servername: SNI, path: urlPath, method: "GET",
      headers: { Host: SNI, "User-Agent": "Mozilla/5.0", Accept: "*/*", "Accept-Encoding": "identity" }, rejectUnauthorized: false, timeout: 60000 }, (r) => {
      const chunks = []; r.on("data", (c) => chunks.push(c));
      r.on("end", () => res({ status: r.statusCode, headers: r.headers, body: Buffer.concat(chunks) }));
    });
    req.on("error", (e) => res({ status: 0, body: Buffer.from(String(e.message)) }));
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.end();
  });
}
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

// build the work list: [localAbsPath, productionUrlPath]
const jobs = [];
const walk = (dir, base) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, e.name);
    const rel = base ? base + "/" + e.name : e.name;
    if (e.isDirectory()) walk(abs, rel);
    else if (e.isFile()) jobs.push({ abs, rel, url: "/" + rel.split(path.sep).join("/") });
  }
};
walk(MIRROR, "");
for (const f of fs.readdirSync(GAMECONFIG)) {
  if (!f.endsWith(".json")) continue;
  jobs.push({ abs: path.join(GAMECONFIG, f), rel: "GameConfig/" + f, url: "/GameConfig/" + f, gameconfig: true });
}
console.log("files to compare:", jobs.length);

const results = [];
let done = 0, same = 0, diff = 0, missing = 0, err = 0;
let idx = 0;
async function worker() {
  while (true) {
    const i = idx++;
    if (i >= jobs.length) return;
    const j = jobs[i];
    const local = fs.readFileSync(j.abs);
    const lsha = sha(local);
    const r = await get(j.url);
    let status, note = null;
    if (r.status === 200) {
      const body = r.headers["content-encoding"] === "gzip" ? zlib.gunzipSync(r.body) : r.body;
      const psha = sha(body);
      if (psha === lsha) { status = "same"; same++; }
      else { status = "diff"; diff++; note = { localBytes: local.length, prodBytes: body.length }; }
    } else if (r.status === 404) { status = "not-in-production"; missing++; }
    else { status = "http-" + r.status; err++; }
    results.push({ rel: j.rel, status, localSha: lsha, note });
    done++;
    if (done % 250 === 0) console.log("  ..." + done + "/" + jobs.length + " same=" + same + " diff=" + diff + " 404=" + missing + " err=" + err);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

const byStatus = {};
for (const r of results) (byStatus[r.status] ||= []).push(r.rel);
const report = { generatedAt: new Date().toISOString(), total: results.length, same: same, diff: diff, notInProduction: missing, errors: err,
  diffFiles: byStatus["diff"] || [], notInProductionFiles: byStatus["not-in-production"] || [], errorFiles: Object.entries(byStatus).filter(([k]) => k.startsWith("http-") || k === "0") };
fs.writeFileSync(path.join(OUT, "mirror-parity.json"), JSON.stringify(report, null, 1));
console.log("\n=== MIRROR PARITY ===");
console.log("total", results.length, "identical", same, "DIFFERENT", diff, "not-in-production", missing, "errors", err);
if (report.diffFiles.length) { console.log("\nDIFFERENT FILES:"); report.diffFiles.slice(0, 60).forEach(f => console.log("  ", f)); }
if (report.notInProductionFiles.length) { console.log("\nNOT IN PRODUCTION:"); report.notInProductionFiles.slice(0, 20).forEach(f => console.log("  ", f)); }
if (report.errorFiles.length) { console.log("\nERRORS:"); report.errorFiles.forEach(([k,v]) => console.log("  ", k, v.length, v.slice(0,5).join(", "))); }





