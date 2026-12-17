// Live byte-parity audit of the whole mirrored Cocos asset tree.
//
// The local IDE serves res/import/*.json (Cocos asset descriptors) and
// res/raw-assets/* (the actual textures, atlases, audio) from
// ide-live/mirror/ide. A descriptor that is not byte-identical to production
// can make the engine load a placeholder - which is how a spaceship turns
// invisible. This tool re-downloads EVERY mirrored file straight from
// production and compares SHA-256 against the local copy.
//
// Production is reached by IP with an SNI + Host header of ide.icode.org.cn.
// Nothing is written back: the audit is read-only for both sides.
//
// usage: node tools/verify-live-asset-parity.mjs [--conc 8] [--out DIR]
import fs from "node:fs"; import path from "node:path"; import https from "node:https"; import crypto from "node:crypto";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const CONC = Number(arg("--conc", 8));
const OUT = arg("--out", path.join("evidence", "131-live-asset-parity"));
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const MIRROR = path.join("ide-live", "mirror", "ide", "static", "game", "res");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

const agent = new https.Agent({ keepAlive: true, maxSockets: CONC * 2, rejectUnauthorized: false });
function get(urlPath, tries = 3) {
  return new Promise((res) => {
    const attempt = (n) => {
      const req = https.request({
        host: HOST, servername: SNI, path: urlPath, method: "GET", agent,
        headers: { Host: SNI, "User-Agent": "Mozilla/5.0", Accept: "*/*", "Accept-Encoding": "identity" },
        rejectUnauthorized: false, timeout: 45000,
      }, (r) => {
        const chunks = []; r.on("data", (c) => chunks.push(c));
        r.on("end", () => {
          const body = Buffer.concat(chunks);
          if (r.statusCode >= 500 && n < tries) { setTimeout(() => attempt(n + 1), 600); return; }
          res({ status: r.statusCode, body });
        });
      });
      req.on("error", (e) => { if (n < tries) { setTimeout(() => attempt(n + 1), 600); return; } res({ status: 0, body: Buffer.from(String(e.message)) }); });
      req.on("timeout", () => { req.destroy(); if (n < tries) { setTimeout(() => attempt(n + 1), 600); return; } res({ status: 0, body: Buffer.from("timeout") }); });
      req.end();
    };
    attempt(1);
  });
}

// ---- enumerate the local mirror --------------------------------------------
const local = [];
for (const dir of ["import", "raw-assets"]) {
  const base = path.join(MIRROR, dir);
  if (!fs.existsSync(base)) continue;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(json|png|jpg|jpeg|atlas|plist|fnt|mp3|wav|mp4|bin|skel)$/i.test(e.name)) {
        local.push({ rel: "static/game/res/" + path.relative(MIRROR, p).split(path.sep).join("/"), abs: p });
      }
    }
  };
  walk(base);
}
log("local files to verify:", local.length);

// The 31 descriptors that were fabricated in an earlier pass and replaced with
// production bytes. They are reported separately: they are the ones the
// "invisible spaceship" defect was traced to.
const FABRATED = new Set([
  "04/04d2bf80-38f7-42d1-b2d1-d78cee7d8d8e.json", "07/079f52c1-8697-4521-9d75-6b833d24186d.json",
  "11/11f3af8e-ab19-4e9a-908e-cb7dab9a7d4a.json", "15/15d1beda-76cb-458f-a1d3-4116b0809144.json",
  "1a/1a29171f-4c0c-4645-b646-1fe81249bbbc.json", "1f/1f0003f0-f54a-48fe-9630-3a1dd2670d4d.json",
  "26/2647763a-1a37-4707-9817-7ad2ec29ed52.json", "2b/2bca29e8-176f-454a-bb0a-8c16a1f32314.json",
  "2f/2f88adea-de2a-4658-98ad-d3015498797e.json", "33/335e977f-eceb-45b5-a61b-090d088959b5.json",
  "37/37b07868-5b5e-4dbc-9c17-ca3cc1e3702e.json", "50/5002e4d3-9171-4041-a816-e69125609e8c.json",
  "51/51b45f66-5ccc-4db2-8d46-9a8502d8d14d.json", "52/5266afc2-155b-4365-81ce-06b060566ffb.json",
  "54/54f526cb-13ea-4068-8ad6-fce96d51eff5.json", "63/634a65e3-9334-4de5-8d01-f94fee90e7f1.json",
  "65/65429536-b4a7-4cbb-8055-27dd3552fa23.json", "68/68ce2dd1-f0e8-434c-8285-a0271e7dd390.json",
  "75/752b01ef-e856-49ca-abb8-4714648b5d10.json", "82/82a71fb8-c124-4ded-a85e-1ace9a212898.json",
  "8a/8abad205-f147-484d-87d0-082fe99fa450.json", "92/92a7ad07-38d3-41ee-80c3-63d51f6cb322.json",
  "96/96ef6e80-9a70-4ed6-80fa-05a7edc1016f.json", "b0/b0364171-19ba-4e1d-8621-262aea15a0aa.json",
  "c3/c32726a8-e097-4b58-a846-dd73d789aad0.json", "c4/c4e6dd82-1974-420a-b889-24dcd8de5b92.json",
  "d2/d256a0cc-ca7f-41de-92bf-2cf8c2609ea6.json", "dd/ddbe9a2f-0442-4aa0-8f5e-1f7dac3015ba.json",
  "e1/e1f05e82-7f90-4f18-aa3b-883cc2e8752f.json", "ea/ea5cd519-e379-4409-93f8-ead17c5de8d2.json",
  "ff/ff431488-62e5-4898-99b7-b5edc569c887.json",
]);

const results = [];
let cursor = 0, done = 0;
const mismatches = [], missing = [], notFound = [], errors = [];
async function worker() {
  while (true) {
    const i = cursor++;
    if (i >= local.length) return;
    const f = local[i];
    const r = await get("/" + f.rel);
    const lbuf = fs.readFileSync(f.abs);
    const rec = { rel: f.rel, status: r.status, localBytes: lbuf.length, prodBytes: r.body.length, localSha: sha(lbuf), prodSha: sha(r.body) };
    rec.identical = rec.localSha === rec.prodSha;
    rec.fabricated = FABRATED.has(f.rel.replace("static/game/res/import/", ""));
    results.push(rec);
    if (r.status === 404) notFound.push(rec.rel);
    else if (r.status !== 200) errors.push({ rel: f.rel, status: r.status, note: r.body.toString("utf8").slice(0, 120) });
    else if (!rec.identical) mismatches.push(rec);
    done++;
    if (done % 250 === 0) log("verified", done + "/" + local.length);
  }
}
await Promise.all(Array.from({ length: CONC }, worker));

const same = results.filter(r => r.identical).length;
const fab = results.filter(r => r.fabricated);
const fabSame = fab.filter(r => r.identical).length;
const report = {
  generatedAt: new Date().toISOString(),
  productionHost: SNI + " (" + HOST + ")",
  filesChecked: results.length,
  identical: same,
  mismatched: mismatches.length,
  notFoundOnProduction: notFound.length,
  transportErrors: errors.length,
  fabricatedDescriptors: { count: fab.length, identicalToProduction: fabSame, mismatched: fab.filter(r => !r.identical).map(r => r.rel) },
  mismatches: mismatches,
  notFound: notFound,
  errors: errors,
  results: results,
};
fs.writeFileSync(path.join(OUT, "live-asset-parity.json"), JSON.stringify(report, null, 1));
log("files", results.length, "identical", same, "mismatched", mismatches.length, "404", notFound.length, "errors", errors.length);
log("fabricated descriptors", fab.length, "identical to live production", fabSame);
if (mismatches.length) log("MISMATCH", mismatches.slice(0, 10).map(m => m.rel).join(", "));
if (notFound.length) log("404", notFound.slice(0, 10).join(", "));
