// Proves the local airship assets are byte-identical to production.
//
// The four Spine ships (airship_rd / airship_lu / freeairship_rd /
// freeairship_lu) plus the two tile-map atlases they reference are compared
// byte for byte against ide.icode.org.cn, so a missing or swapped ship
// texture cannot hide behind a "the file exists locally" claim.
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import crypto from "node:crypto";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";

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
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

const WANT = [
  "sp/airship_rd/skeleton.json", "sp/airship_rd/skeleton.atlas", "sp/airship_rd/skeleton.png",
  "sp/airship_lu/skeleton.json", "sp/airship_lu/skeleton.atlas", "sp/airship_lu/skeleton.png",
  "sp/freeairship_rd/skeleton.json", "sp/freeairship_rd/skeleton.atlas", "sp/freeairship_rd/skeleton.png",
  "sp/freeairship_lu/skeleton.json", "sp/freeairship_lu/skeleton.atlas", "sp/freeairship_lu/skeleton.png",
  "map/airship1.png", "map/airship2.png", "map/airship1", "map/airship2",
];

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "src", "settings.js"), "utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[String(v[0])] ||= []).push({ key: k, type: v[1], tok });
}

const rows = [];
let same = 0, diff = 0, missing = 0, noProd = 0;
for (const p of WANT) {
  for (const b of byPath[p] || []) {
    const uuid = dash(decodeUuid(b.tok));
    const rel = path.join("import", uuid.slice(0, 2), uuid + ".json");
    const ip = path.join(RES, rel);
    const url = "/static/game/res/" + rel.split(path.sep).join("/");
    // a texture asset keeps its metadata in res/import and its image bytes in
    // res/raw-assets, so both parts have to be compared
    const rawRel = path.join("raw-assets", uuid.slice(0, 2), uuid + ".png");
    const rawIp = path.join(RES, rawRel);
    const rawUrl = "/static/game/res/" + rawRel.split(path.sep).join("/");
    const targets = [{ kind: "meta", ip, url }];
    if (b.type === 2) targets.push({ kind: "image", ip: rawIp, url: rawUrl });
    if (b.type === 5) {
      const atlasRel = path.join("raw-assets", uuid.slice(0, 2), uuid + ".atlas");
      targets.push({ kind: "atlas", ip: path.join(RES, atlasRel), url: "/static/game/res/" + atlasRel.split(path.sep).join("/") });
    }
    for (const t of targets) {
    if (!fs.existsSync(t.ip)) { missing++; rows.push({ path: p, kind: t.kind, uuid, state: "missing-local", url: t.url }); continue; }
    const local = fs.readFileSync(t.ip);
    const r = await get(t.url);
    if (r.status !== 200) { noProd++; rows.push({ path: p, kind: t.kind, uuid, state: "prod-" + r.status, url: t.url }); continue; }
    const eq = sha(local) === sha(r.body);
    if (eq) same++; else diff++;
    rows.push({ path: p, kind: t.kind, uuid, state: eq ? "identical" : "DIFFERS", bytes: local.length, prodBytes: r.body.length,
      localSha: sha(local), prodSha: sha(r.body), url });
    }
  }
}
const report = { generatedAt: new Date().toISOString(), host: SNI, total: rows.length, identical: same, differs: diff, missingLocal: missing, productionNotServed: noProd, rows };
fs.mkdirSync(path.join(ROOT, "evidence", "107-airship-parity"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "evidence", "107-airship-parity", "airship-parity.json"), JSON.stringify(report, null, 1));
console.log("airship assets checked:", rows.length);
console.log("  byte-identical to production:", same);
console.log("  differs:", diff);
console.log("  missing locally:", missing);
console.log("  production not served:", noProd);
for (const r of rows) console.log("  ", r.state, r.path, r.bytes ?? "", r.prodBytes ?? "", r.url);
console.log(diff === 0 && missing === 0 && noProd === 0 ? "AIRSHIP PARITY: PASS" : "AIRSHIP PARITY: FAIL");
