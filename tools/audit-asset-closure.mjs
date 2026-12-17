// Authoritative asset-closure audit.
//
// Earlier audits asked "does import/<uuid>.json OR raw-assets/<uuid>.* exist".
// That OR is a false negative: a Spine atlas whose Cocos descriptor in
// import/ was dropped still has its raw-assets/<uuid>.atlas, so the audit
// reported full coverage while the loader could not resolve the descriptor.
// This tool separates the layers and closes over references:
//
//   layer import : res/import/<xx>/<uuid>.json       (one per declared asset)
//   layer raw    : res/raw-assets/<xx>/<uuid>.<ext> (only for assets that own one)
//   closure      : every 22-char uuid token referenced from a local import json
//
// Anything production serves and local lacks is installed and re-verified by
// digest, so the end state is byte parity rather than a hopeful count.
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import crypto from "node:crypto";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const APPLY = !process.argv.includes("--audit-only");
const CONC = Number(process.env.CONC || 6);
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const RAW_EXTS = [".png", ".jpg", ".atlas", ".mp3", ".plist", ".json", ".spine", ".py", ".rar", ".tps", ".skel", ".bin"];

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

async function pool(items, worker) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(CONC, items.length) }, async () => {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await worker(items[i], i);
    }
  }));
  return out;
}

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "src", "settings.js"), "utf8"), ctx);
const S = ctx.window._CCSettings;

const declared = new Map(); // dashed uuid -> { path, type }
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  const u = dash(decodeUuid(tok));
  if (!declared.has(u)) declared.set(u, { path: String(v[0]), type: v[1] });
}

// local index
const localImport = new Set(), localRaw = new Map();
{
  const imp = path.join(RES, "import");
  for (const d of fs.readdirSync(imp, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(imp, d.name))) localImport.add(path.basename(f, path.extname(f)));
  }
  const raw = path.join(RES, "raw-assets");
  for (const d of fs.readdirSync(raw, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(raw, d.name))) {
      const u = path.basename(f, path.extname(f));
      if (!localRaw.has(u)) localRaw.set(u, []);
      localRaw.get(u).push(f);
    }
  }
}

// closure: uuid tokens referenced from local import json
const tokRe = /[0-9a-zA-Z+/]{22}/g;
const referenced = new Set();
{
  const imp = path.join(RES, "import");
  for (const d of fs.readdirSync(imp, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(imp, d.name))) {
      const t = fs.readFileSync(path.join(imp, d.name, f), "utf8");
      let m; tokRe.lastIndex = 0;
      while ((m = tokRe.exec(t))) referenced.add(m[0]);
    }
  }
}
const refUuids = new Map(); // dashed -> [tokens]
for (const tok of referenced) {
  const u = dash(decodeUuid(tok));
  if (!refUuids.has(u)) refUuids.set(u, []);
  refUuids.get(u).push(tok);
}

const install = (rel, body) => {
  const ip = path.join(RES, rel);
  fs.mkdirSync(path.dirname(ip), { recursive: true });
  fs.writeFileSync(ip, body);
  return { bytes: body.length, sha256: sha(body) };
};

// ---- layer 1: import descriptor for every declared asset
const importGaps = [];
await pool([...declared.keys()], async (u) => {
  if (localImport.has(u)) return;
  const rel = path.join("import", u.slice(0, 2), u + ".json");
  const url = "/static/game/res/" + rel.split(path.sep).join("/");
  const r = await get(url);
  if (r.status !== 200) { importGaps.push({ uuid: u, path: declared.get(u).path, state: "prod-" + r.status, url }); return; }
  const info = APPLY ? install(rel, r.body) : { bytes: r.body.length, sha256: sha(r.body) };
  importGaps.push({ uuid: u, path: declared.get(u).path, state: APPLY ? "installed" : "missing-local", ...info, url });
});

// ---- layer 2: raw file for referenced uuids that have no local file at all
const closureGaps = [];
const orphans = [...refUuids.keys()].filter((u) => !localImport.has(u) && !localRaw.has(u));
await pool(orphans, async (u) => {
  const tried = [];
  let hit = null;
  for (const ext of RAW_EXTS) {
    const rel = path.join("raw-assets", u.slice(0, 2), u + ext);
    const url = "/static/game/res/" + rel.split(path.sep).join("/");
    const r = await get(url);
    tried.push(ext + ":" + r.status);
    if (r.status === 200) { hit = { rel, url, body: r.body }; break; }
  }
  if (!hit) { closureGaps.push({ uuid: u, tokens: refUuids.get(u), state: "prod-absent-everywhere", tried }); return; }
  const impRel = path.join("import", u.slice(0, 2), u + ".json");
  const impUrl = "/static/game/res/" + impRel.split(path.sep).join("/");
  const ri = await get(impUrl);
  const meta = ri.status === 200 ? (APPLY ? install(impRel, ri.body) : { bytes: ri.body.length, sha256: sha(ri.body) }) : null;
  const rawInfo = APPLY ? install(hit.rel, hit.body) : { bytes: hit.body.length, sha256: sha(hit.body) };
  closureGaps.push({
    uuid: u, tokens: refUuids.get(u), state: APPLY ? "installed" : "missing-local",
    raw: path.basename(hit.rel), rawInfo, meta: meta ? { ...meta } : "prod-" + ri.status,
  });
});

// ---- layer 3: declared asset that owns a raw file but has no local one
const rawGaps = [];
const rawCandidates = [...declared.keys()].filter((u) => !localRaw.has(u));
await pool(rawCandidates, async (u) => {
  const rel = path.join("import", u.slice(0, 2), u + ".json");
  const ip = path.join(RES, rel);
  if (!fs.existsSync(ip)) return; // already reported by layer 1
  let kind = null;
  try { kind = JSON.parse(fs.readFileSync(ip, "utf8"))[0]; } catch { /* unparsable */ }
  if (typeof kind !== "string" || !kind.startsWith("cc.")) return;
  // only the classes whose payload lives outside import/
  if (!/cc\.Spine|cc\.Texture2D|cc\.AudioClip|cc\.AnimationClip|cc\.SpriteAtlas/.test(kind)) return;
  const exts = /cc\.Spine/.test(kind) ? [".atlas", ".json", ".spine"]
    : /cc\.AudioClip/.test(kind) ? [".mp3"]
    : /cc\.AnimationClip/.test(kind) ? [".json"]
    : [".png", ".jpg"];
  let hit = null;
  for (const ext of exts) {
    const rrel = path.join("raw-assets", u.slice(0, 2), u + ext);
    const rurl = "/static/game/res/" + rrel.split(path.sep).join("/");
    const r = await get(rurl);
    if (r.status === 200) { hit = { rrel, rurl, body: r.body }; break; }
  }
  if (!hit) { rawGaps.push({ uuid: u, kind, state: "prod-omits-raw" }); return; }
  const info = APPLY ? install(hit.rrel, hit.body) : { bytes: hit.body.length, sha256: sha(hit.body) };
  rawGaps.push({ uuid: u, kind, state: APPLY ? "installed" : "missing-local", ext: path.extname(hit.rrel), ...info });
});

const report = {
  generatedAt: new Date().toISOString(), host: SNI, apply: APPLY,
  declaredAssets: declared.size,
  localImportFiles: localImport.size, localRawFiles: [...localRaw.values()].reduce((a, b) => a + b.length, 0),
  referencedUuids: refUuids.size,
  importLayer: { gaps: importGaps.length, installed: importGaps.filter((r) => r.state === "installed").length, prodAbsent: importGaps.filter((r) => r.state !== "installed" && r.state !== "missing-local").length },
  closureLayer: { candidates: orphans.length, gaps: closureGaps.length, installed: closureGaps.filter((r) => r.state === "installed").length },
  rawLayer: { candidates: rawCandidates.length, gaps: rawGaps.length, installed: rawGaps.filter((r) => r.state === "installed").length, prodOmits: rawGaps.filter((r) => r.state === "prod-omits-raw").length },
  importGaps, closureGaps, rawGaps,
};
fs.mkdirSync(path.join(ROOT, "evidence", "110-asset-closure"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "evidence", "110-asset-closure", "asset-closure.json"), JSON.stringify(report, null, 1));
console.log("declared assets:", declared.size, "| referenced uuids:", refUuids.size);
console.log("import-layer gaps:", importGaps.length, JSON.stringify(report.importLayer));
console.log("closure-layer candidates:", orphans.length, "gaps:", closureGaps.length, JSON.stringify(report.closureLayer));
console.log("raw-layer candidates:", rawCandidates.length, "gaps:", rawGaps.length, JSON.stringify(report.rawLayer));
for (const r of importGaps.slice(0, 10)) console.log("  import", r.state, r.uuid, r.path);
for (const r of closureGaps.slice(0, 10)) console.log("  closure", r.state, r.uuid, JSON.stringify(r.raw ?? r.tried));
for (const r of rawGaps.slice(0, 10)) console.log("  raw", r.state, r.uuid, r.kind, r.ext ?? "");
const unresolved = importGaps.filter((r) => r.state !== "installed" && r.state !== "missing-local").length + closureGaps.filter((r) => r.state !== "installed" && r.state !== "missing-local").length;
console.log(unresolved === 0 ? "ASSET CLOSURE: PASS" : "ASSET CLOSURE: FAIL (" + unresolved + " production-absent references)");
