// FULL mirror byte-parity: every file under ide-live/mirror/ide, not just res/.
//
// The res/-only audit (tools/verify-live-asset-parity.mjs) covers the Cocos
// asset tree. This one additionally covers the per-level panel artwork under
// static/images/{commands,knowledge,hour,comment,welcome,audio,videoplay} plus
// the IDE shell (index.html / js / css / video / media). Those are exactly the
// assets a missing level screenshot shows up in.
//
// Local-only files that we intentionally added on top of the upstream mirror
// (UI shell CSS, cache-busted copies) are reported separately as "localOnly"
// instead of being counted as production mismatches.
import fs from "node:fs"; import path from "node:path"; import https from "node:https"; import crypto from "node:crypto"; import zlib from "node:zlib";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const CONC = Number(arg("--conc", 8));
const OUT = arg("--out", path.join("evidence", "137-mirror-full-parity"));
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const ROOT = path.join("ide-live", "mirror", "ide");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

// files we created locally on purpose; never expected upstream
const LOCAL_ONLY = [
  /^static\/local-ui\.css$/,
  /__q3f[0-9a-f]+$/,
  /^static\/game\/res\/local-/,
];

const agent = new https.Agent({ keepAlive: true, maxSockets: CONC * 2, rejectUnauthorized: false });
function get(urlPath, tries = 3) {
  return new Promise((res) => {
    const attempt = (n) => {
      const req = https.request({ host: HOST, servername: SNI, path: urlPath, method: "GET", agent,
        headers: { Host: SNI, "User-Agent": "Mozilla/5.0", Accept: "*/*", "Accept-Encoding": "identity" },
        rejectUnauthorized: false, timeout: 45000 }, (r) => {
        const chunks = []; r.on("data", (c) => chunks.push(c));
        r.on("end", () => { const body = Buffer.concat(chunks);
          if (r.statusCode >= 500 && n < tries) { setTimeout(() => attempt(n + 1), 600); return; }
          res({ status: r.statusCode, body }); });
      });
      req.on("error", (e) => { if (n < tries) { setTimeout(() => attempt(n + 1), 600); return; } res({ status: 0, body: Buffer.from(String(e.message)) }); });
      req.on("timeout", () => { req.destroy(); if (n < tries) { setTimeout(() => attempt(n + 1), 600); return; } res({ status: 0, body: Buffer.from("timeout") }); });
      req.end();
    };
    attempt(1);
  });
}

const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else files.push({ rel: path.relative(ROOT, p).split(path.sep).join("/"), abs: p });
  }
})(ROOT);
log("local files to verify:", files.length);

let cursor = 0, done = 0;
const identical = [], mismatched = [], notFound = [], errors = [], localOnly = [];
async function worker() {
  while (true) {
    const i = cursor++; if (i >= files.length) return;
    const f = files[i];
    if (LOCAL_ONLY.some((re) => re.test(f.rel))) { localOnly.push({ rel: f.rel, bytes: fs.statSync(f.abs).size }); report(); continue; }
    const r = await get("/" + f.rel);
    // Production force-gzips text assets even when we ask for identity, so the
    // raw body is NOT the served file. Decompress before hashing or every text
    // asset reports a bogus mismatch.
    let body = r.body, wasGzip = false;
    if (r.status === 200 && r.body.length > 2 && r.body[0] === 0x1f && r.body[1] === 0x8b) {
      try { body = zlib.gunzipSync(r.body); wasGzip = true; }
      catch { body = r.body; wasGzip = false; }
    }
    const lb = fs.readFileSync(f.abs);
    if (r.status === 200) {
      const l = sha(lb), p = sha(body);
      (l === p ? identical : mismatched).push({ rel: f.rel, gzip: wasGzip, localBytes: lb.length, prodBytes: body.length, localSha: l, prodSha: p });
    } else if (r.status === 404) notFound.push({ rel: f.rel, localBytes: lb.length });
    else errors.push({ rel: f.rel, status: r.status, msg: r.body.toString("utf8").slice(0, 120) });
    report();
  }
}
function report() {
  done++;
  if (done % 1000 === 0 || done === files.length) log(`verified ${done}/${files.length}`);
}
await Promise.all(Array.from({ length: CONC }, worker));

const summary = { generatedAt: new Date().toISOString(), production: `${SNI} (${HOST})`,
  filesChecked: files.length, identical: identical.length, mismatched: mismatched.length,
  notFoundOnProduction: notFound.length, transportErrors: errors.length, localOnlyAdditions: localOnly.length,
  mismatches: mismatched, notFound, errors, localOnly };
fs.writeFileSync(path.join(OUT, "mirror-full-parity.json"), JSON.stringify(summary, null, 1));
log(`files ${files.length} identical ${identical.length} mismatched ${mismatched.length} 404 ${notFound.length} errors ${errors.length} localOnly ${localOnly.length}`);
if (mismatched.length) log("mismatched sample:", mismatched.slice(0, 10).map(m => m.rel).join(", "));
if (notFound.length) log("404 sample:", notFound.slice(0, 10).map(m => m.rel).join(", "));

