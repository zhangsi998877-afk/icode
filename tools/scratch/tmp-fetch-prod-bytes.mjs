import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import zlib from "node:zlib";
import crypto from "node:crypto";

const ROOT = process.cwd();
const MIRROR = path.join(ROOT, "ide-live", "mirror", "ide");
const OUT = path.join(ROOT, "evidence", "98-prod-bytes");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
fs.mkdirSync(OUT, { recursive: true });

const report = JSON.parse(fs.readFileSync("evidence/97-mirror-parity/mirror-parity.json", "utf8"));
const files = report.diffFiles;
console.log("fetching", files.length, "files");

function get(urlPath) {
  return new Promise((res) => {
    const req = https.request({ host: HOST, servername: SNI, path: urlPath, method: "GET",
      headers: { Host: SNI, "User-Agent": "Mozilla/5.0", Accept: "*/*", "Accept-Encoding": "identity" }, rejectUnauthorized: false, timeout: 60000 }, (r) => {
      const chunks = []; r.on("data", (c) => chunks.push(c)); r.on("end", () => {
        const body = Buffer.concat(chunks);
        res({ status: r.statusCode, body: r.headers["content-encoding"] === "gzip" ? zlib.gunzipSync(body) : body });
      });
    });
    req.on("error", (e) => res({ status: 0, body: Buffer.from(String(e.message)) }));
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.end();
  });
}
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

const out = [];
for (const rel of files) {
  const url = "/" + rel.split(path.sep).join("/");
  const r = await get(url);
  if (r.status !== 200) { console.log("FAIL", r.status, rel); out.push({ rel, status: r.status }); continue; }
  const dest = path.join(OUT, rel.split("/").join("__"));
  fs.writeFileSync(dest, r.body);
  const localAbs = path.join(MIRROR, rel);
  const local = fs.existsSync(localAbs) ? fs.readFileSync(localAbs) : null;
  out.push({ rel, status: r.status, bytes: r.body.length, localBytes: local ? local.length : null,
    prodSha: sha(r.body), localSha: local ? sha(local) : null,
    dest: path.relative(ROOT, dest) });
  console.log("OK", rel, r.body.length, "local:", local ? local.length : "n/a");
}
fs.writeFileSync(path.join(OUT, "fetch-report.json"), JSON.stringify(out, null, 1));
console.log("done");
