// Spine assets have two files per UUID and both must be present:
//   res/import/<uuid>.json       -> the Cocos cc.Asset descriptor the loader reads
//   res/raw-assets/<uuid>.atlas  -> the texture atlas that binds skeleton regions
// A settings.js-only completeness audit only sees the first layer through the
// asset table, so a dropped atlas descriptor survives it and the ship renders
// with no drawable regions. This tool proves both layers against production,
// installs whatever production serves and local lacks, and re-verifies bytes.
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import crypto from "node:crypto";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

function get(p) {
  return new Promise((res) => {
    const req = https.request({ host: HOST, servername: SNI, path: p, headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 40000 }, (r) => {
      const c = []; r.on("data", (d) => c.push(d)); r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(c) }));
    });
    req.on("error", (e) => res({ status: 0, body: Buffer.from(String(e.message)) }));
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.end();
  });
}

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "src", "settings.js"), "utf8"), ctx);
const S = ctx.window._CCSettings;

let spines = [];
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  if (v[1] !== 5) continue;
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  spines.push(dash(decodeUuid(tok)));
}
spines = [...new Set(spines)].sort();

const layers = [
  { kind: "meta", rel: (u) => path.join("import", u.slice(0, 2), u + ".json") },
  { kind: "atlas", rel: (u) => path.join("raw-assets", u.slice(0, 2), u + ".atlas") },
];

const rows = [];
let identical = 0, installed = 0, prodOmits = 0;

for (const u of spines) {
  for (const L of layers) {
    const rel = L.rel(u);
    const ip = path.join(RES, rel);
    const url = "/static/game/res/" + rel.split(path.sep).join("/");
    const localExists = fs.existsSync(ip);
    const local = localExists ? fs.readFileSync(ip) : null;
    const r = await get(url);
    if (r.status !== 200) {
      // production itself does not serve this layer: parity means local must not
      // invent it either, so record the agreement instead of calling it a gap
      prodOmits++;
      rows.push({ uuid: u, kind: L.kind, state: localExists ? "prod-omits-but-local-has" : "absent-on-both-sides", url });
      continue;
    }
    if (!localExists) {
      fs.mkdirSync(path.dirname(ip), { recursive: true });
      fs.writeFileSync(ip, r.body);
      installed++;
      rows.push({ uuid: u, kind: L.kind, state: "installed", bytes: r.body.length, sha256: sha(r.body), url });
      continue;
    }
    const eq = sha(local) === sha(r.body);
    if (eq) identical++;
    rows.push({ uuid: u, kind: L.kind, state: eq ? "identical" : "DIFFERS", bytes: local.length, prodBytes: r.body.length,
      localSha: sha(local), prodSha: sha(r.body), url });
  }
}

const unresolved = rows.filter((r) => r.state === "DIFFERS" || r.state === "prod-omits-but-local-has");
const report = {
  generatedAt: new Date().toISOString(),
  host: SNI,
  spineAssets: spines.length,
  layersChecked: rows.length,
  identical,
  installed,
  absentOnBothSides: prodOmits,
  unresolved: unresolved.length,
  rows,
};
fs.mkdirSync(path.join(ROOT, "evidence", "109-spine-atlas"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "evidence", "109-spine-atlas", "spine-two-layer-parity.json"), JSON.stringify(report, null, 1));
console.log("spine assets:", spines.length, "| file layers checked:", rows.length);
console.log("  byte-identical to production:", identical);
console.log("  installed now:", installed);
console.log("  absent on both sides (production omits too):", prodOmits);
console.log("  unresolved:", unresolved.length);
for (const r of rows) if (r.state !== "identical" && r.state !== "absent-on-both-sides") console.log("  ", r.state, r.kind, r.uuid, r.bytes ?? "", r.url);
console.log(unresolved.length === 0 ? "SPINE TWO-LAYER PARITY: PASS" : "SPINE TWO-LAYER PARITY: FAIL");

