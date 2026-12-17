// Completes the Spine texture-atlas layer that a settings.js-only audit cannot
// see: every cc.Spine asset ships its skeleton.json in res/import and its
// texture atlas in res/raw-assets, and the atlas is what binds a skeleton to
// its image. A missing atlas leaves the ship on screen with no drawable
// regions, which is exactly the "spaceship not visible" symptom.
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
const WANT_LOCAL_ONLY = process.argv.includes("--local-only");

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

const spines = [];
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  if (v[1] !== 5) continue; // cc.Spine
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  spines.push({ uuid: dash(decodeUuid(tok)) });
}
spines.sort((a, b) => a.uuid.localeCompare(b.uuid));

const rows = [];
let present = 0, installed = 0, identical = 0, differs = 0, prodMissing = 0;

for (const s of spines) {
  const rel = path.join("raw-assets", s.uuid.slice(0, 2), s.uuid + ".atlas");
  const ip = path.join(RES, rel);
  const url = "/static/game/res/" + rel.split(path.sep).join("/");
  const metaRel = path.join("import", s.uuid.slice(0, 2), s.uuid + ".json");
  const metaIp = path.join(RES, metaRel);
  const label = fs.existsSync(metaIp)
    ? (() => { try { return path.basename(JSON.parse(fs.readFileSync(metaIp, "utf8"))[0] || "spine"); } catch { return "spine"; } })()
    : "spine";
  if (fs.existsSync(ip)) {
    present++;
    if (WANT_LOCAL_ONLY) { rows.push({ label, uuid: s.uuid, state: "present" }); continue; }
    const r = await get(url);
    if (r.status !== 200) { rows.push({ label, uuid: s.uuid, state: "prod-" + r.status }); prodMissing++; continue; }
    const local = fs.readFileSync(ip);
    const eq = sha(local) === sha(r.body);
    if (eq) identical++; else differs++;
    rows.push({ label, uuid: s.uuid, state: eq ? "identical" : "DIFFERS", bytes: local.length, prodBytes: r.body.length, url });
    continue;
  }
  if (WANT_LOCAL_ONLY) { rows.push({ label, uuid: s.uuid, state: "missing-local" }); continue; }
  const r = await get(url);
  if (r.status !== 200) {
    prodMissing++;
    rows.push({ label, uuid: s.uuid, state: "prod-" + r.status, url });
    continue;
  }
  fs.mkdirSync(path.dirname(ip), { recursive: true });
  fs.writeFileSync(ip, r.body);
  installed++;
  rows.push({ label, uuid: s.uuid, state: "installed", bytes: r.body.length, sha256: sha(r.body), url });
}

const missing = rows.filter((r) => r.state === "missing-local" || r.state.startsWith("prod-") || r.state === "DIFFERS");
const report = {
  generatedAt: new Date().toISOString(),
  host: SNI,
  spineAssets: spines.length,
  atlasPresent: present,
  installed,
  identical,
  differs,
  productionNotServed: prodMissing,
  unresolved: missing.length,
  rows,
};
fs.mkdirSync(path.join(ROOT, "evidence", "109-spine-atlas"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "evidence", "109-spine-atlas", "spine-atlas.json"), JSON.stringify(report, null, 1));
console.log("spine assets in settings.js:", spines.length);
console.log("  atlas already present:", present);
console.log("  installed now:", installed);
console.log("  byte-identical to production:", identical);
console.log("  differs:", differs);
console.log("  production not served:", prodMissing);
console.log("  unresolved:", missing.length);
for (const r of rows) if (r.state !== "present" && r.state !== "identical") console.log("  ", r.state, r.label, r.uuid, r.bytes ?? "", r.url ?? "");
console.log(differs === 0 && prodMissing === 0 && missing.length === 0 ? "SPINE ATLAS: PASS" : "SPINE ATLAS: FAIL");
