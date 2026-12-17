// Repairs the Cocos `res/` mirror against production.
//
// Two defect classes are fixed here:
//   A) FABRICATED spine SkeletonData  - a previous pass fabricated these from the
//      .atlas file (bones=3, slots=2, hash=""). Cocos loads them without error
//      but the spine has no real bone/slot hierarchy, so the entity renders as an
//      EMPTY node. The spaceship was therefore invisible and Dev appeared to float.
//      Fix: replace the import JSON with the authentic production bytes.
//   B) MISSING raw/import assets      - never mirrored at all (atlases, backgrounds,
//      plists, particle sheets, DATAVO payloads).
//
// Production is reached directly by IP with an SNI/Host header, because
// ide.icode.org.cn is mapped to 127.0.0.1 in the hosts file.
//
// Usage: node tools/fetch-authentic-assets.mjs [--dry]
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const DRY = process.argv.includes("--dry");

const EXT = { 0: "json", 2: "png", 3: "mp3", 4: "wav", 5: "atlas", 6: "mp4", 7: "plist", 8: "plist", 9: "json", 10: "fnt" };
// For a declared path, the on-disk extension can differ from the type default
// (e.g. a type-5 "Text" asset may be .atlas, .spine, .py, .rar, ...).
const EXT_BY_PATH = { ".atlas": "atlas", ".spine": "spine", ".plist": "plist", ".png": "png", ".jpg": "jpg", ".jpeg": "jpg", ".json": "json", ".mp3": "mp3", ".mp4": "mp4", ".py": "py", ".rar": "rar", ".tps": "tps", ".fnt": "fnt" };

function get(urlPath) {
  return new Promise((res) => {
    const req = https.request({
      host: HOST, servername: SNI, path: urlPath, method: "GET",
      headers: { Host: SNI, "User-Agent": "Mozilla/5.0", Accept: "*/*" },
      rejectUnauthorized: false, timeout: 40000,
    }, (r) => {
      const chunks = []; r.on("data", (c) => chunks.push(c));
      r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(chunks) }));
    });
    req.on("error", (e) => res({ status: 0, body: Buffer.from(String(e.message)) }));
    req.on("timeout", () => { req.destroy(new Error("timeout")); });
    req.end();
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- settings -> raw asset table -------------------------------------------
const settingsCtx = { window: {} };
vm.createContext(settingsCtx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "src", "settings.js"), "utf8"), settingsCtx);
const S = settingsCtx.window._CCSettings;
fs.writeFileSync(path.join(ROOT, "tools", "tmp-settings.json"), JSON.stringify(S));

const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push({ key: k, type: v[1], tok });
}

const importPath = (uuid) => path.join(RES, "import", uuid.slice(0, 2), uuid + ".json");
const rawPath = (uuid, ext) => path.join(RES, "raw-assets", uuid.slice(0, 2), uuid + "." + ext);

const report = { replacedSpines: [], fetchedAssets: [], stillMissing: [], notFound404: [] };
let ok = 0, fail = 0;

// ---- A) replace fabricated spine SkeletonData --------------------------------
const spineTargets = [];
for (const [p, list] of Object.entries(byPath)) {
  if (!/skeleton\.json$/.test(p)) continue;
  for (const b of list) {
    const uuid = dash(decodeUuid(b.tok));
    const ip = importPath(uuid);
    let fabricated = false;
    if (fs.existsSync(ip)) {
      try {
        const j = JSON.parse(fs.readFileSync(ip, "utf8"));
        const sj = j && j._skeletonJson;
        fabricated = !!(sj && sj.skeleton && !sj.skeleton.hash);
      } catch { fabricated = true; }
    } else fabricated = true;
    if (fabricated) spineTargets.push({ path: p, uuid, ip, tok: b.tok });
  }
}
console.log("fabricated / absent spine SkeletonData to replace:", spineTargets.length);
for (const t of spineTargets) {
  const url = "/static/game/res/import/" + t.uuid.slice(0, 2) + "/" + t.uuid + ".json";
  const r = await get(url);
  if (r.status === 200) {
    let good = false, info = {};
    try {
      const j = JSON.parse(r.body.toString("utf8"));
      const sj = j && j._skeletonJson;
      // A fabricated skeleton always carries skeleton.hash === "". Authentic
      // production payloads either have a real hash or no "skeleton" header at
      // all (Cocos particle spines legitimately omit it).
      good = !!(sj && (sj.bones || sj.slots) && (!sj.skeleton || !!sj.skeleton.hash));
      info = { bones: (sj.bones || []).length, slots: (sj.slots || []).length, anims: Object.keys(sj.animations || {}), hash: (sj.skeleton && sj.skeleton.hash) || "(headerless)", textures: (j.textures || []).map((x) => x.__uuid__) };
    } catch (e) { info = { parseError: String(e.message) }; }
    if (good) {
      if (!DRY) { fs.mkdirSync(path.dirname(t.ip), { recursive: true }); fs.writeFileSync(t.ip, r.body); }
      report.replacedSpines.push({ path: t.path, uuid: t.uuid, bytes: r.body.length, ...info });
      console.log("  OK  ", t.path.padEnd(34), "bones", String(info.bones).padStart(3), "slots", String(info.slots).padStart(3), "anims", (info.anims || []).join(","), "hash", info.hash);
      ok++;
    } else {
      report.stillMissing.push({ path: t.path, uuid: t.uuid, note: "production payload has no skeleton hash", info });
      console.log("  BAD ", t.path, "production payload unusable", JSON.stringify(info).slice(0, 160));
      fail++;
    }
  } else {
    report.notFound404.push({ path: t.path, uuid: t.uuid, url, status: r.status });
    console.log("  404 ", t.path, url);
    fail++;
  }
  await sleep(40);
}

// ---- B) fetch every still-missing raw/import asset --------------------------
const missing = [];
for (const [p, list] of Object.entries(byPath)) {
  for (const b of list) {
    const uuid = dash(decodeUuid(b.tok));
    const ip = importPath(uuid);
    if (fs.existsSync(ip)) continue;
    const ext = EXT_BY_PATH[path.extname(p).toLowerCase()] || EXT[b.type] || "bin";
    const rp = rawPath(uuid, ext);
    if (fs.existsSync(rp)) continue;
    missing.push({ path: p, uuid, ext, ip, rp, type: b.type });
  }
}
console.log("\nmissing assets to fetch:", missing.length);
for (const m of missing) {
  // The import JSON is what Cocos actually loads; the raw file is the original bytes.
  const rawUrl = "/static/game/res/raw-assets/" + m.uuid.slice(0, 2) + "/" + m.uuid + "." + m.ext;
  const impUrl = "/static/game/res/import/" + m.uuid.slice(0, 2) + "/" + m.uuid + ".json";
  let wrote = [];
  const r1 = await get(impUrl);
  if (r1.status === 200) { if (!DRY) { fs.mkdirSync(path.dirname(m.ip), { recursive: true }); fs.writeFileSync(m.ip, r1.body); } wrote.push("import:" + r1.body.length); }
  const r2 = await get(rawUrl);
  if (r2.status === 200) { if (!DRY) { fs.mkdirSync(path.dirname(m.rp), { recursive: true }); fs.writeFileSync(m.rp, r2.body); } wrote.push("raw:" + r2.body.length); }
  if (wrote.length) { report.fetchedAssets.push({ path: m.path, uuid: m.uuid, ext: m.ext, wrote }); ok++; }
  else { report.stillMissing.push({ path: m.path, uuid: m.uuid, ext: m.ext, note: "not served by production" }); fail++; }
  if (r1.status !== 200 || r2.status !== 200) await sleep(25);
}
// ---- C) every texture referenced by a spine must exist locally ------------
console.log("\nchecking spine texture references...");
let texFetched = 0; const texMissing = []; const seenTex = new Set();
for (const [p, list] of Object.entries(byPath)) {
  if (!/skeleton\.json$/.test(p)) continue;
  for (const b of list) {
    const ip = importPath(dash(decodeUuid(b.tok)));
    if (!fs.existsSync(ip)) continue;
    let j; try { j = JSON.parse(fs.readFileSync(ip, "utf8")); } catch { continue; }
    for (const t of (j.textures || [])) {
      const tok = t.__uuid__; if (!tok || seenTex.has(tok)) continue; seenTex.add(tok);
      const tu = dash(decodeUuid(tok));
      const tip = importPath(tu), trp = rawPath(tu, "png");
      if (fs.existsSync(tip) && fs.existsSync(trp)) continue;
      const r1 = await get("/static/game/res/import/" + tu.slice(0,2) + "/" + tu + ".json");
      if (r1.status === 200 && !DRY) { fs.mkdirSync(path.dirname(tip), { recursive: true }); fs.writeFileSync(tip, r1.body); }
      const r2 = await get("/static/game/res/raw-assets/" + tu.slice(0,2) + "/" + tu + ".png");
      if (r2.status === 200 && !DRY) { fs.mkdirSync(path.dirname(trp), { recursive: true }); fs.writeFileSync(trp, r2.body); }
      if (r1.status === 200 || r2.status === 200) { texFetched++; console.log("  tex OK ", tu, "import", r1.status, "raw", r2.status); }
      else { texMissing.push(tu); console.log("  tex MISS", tu); }
    }
  }
}
report.texturesFetched = texFetched; report.texturesMissing = texMissing;
console.log("textures fetched:", texFetched, " missing:", texMissing.length);

fs.writeFileSync(path.join(ROOT, "tools", "lib", "authentic-asset-report.json"), JSON.stringify(report, null, 1));
console.log("\nreplaced spines:", report.replacedSpines.length, " fetched assets:", report.fetchedAssets.length,
  " still missing:", report.stillMissing.length, " (ok=" + ok + " fail=" + fail + ")");
if (report.stillMissing.length) for (const s of report.stillMissing.slice(0, 40)) console.log("   still:", s.path, s.uuid, s.note || "");
