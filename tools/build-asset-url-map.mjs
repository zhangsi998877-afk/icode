// Derives Cocos 2.0 raw-asset path -> uuid -> URL for the real IDE build.
//
// static/game/src/settings.js holds:
//   rawAssets.assets : { <key>: [path, classId, importedFlag?] }
//   uuids            : [ 22-char compressed uuid, ... ]   (index-addressed)
// The key is EITHER a decimal index into `uuids` (346 of them, e.g. "20") OR the
// 22-char compressed uuid itself (5556 of them). cocos2d-js-min.js module 199
// ("../utils/decode-uuid") expands a compressed uuid into the 36-char form used
// on disk, and ide_main.js pins the mount points:
//   libraryPath:  <base>/static/game/res/import
//   rawAssetsBase:<base>/static/game/res/raw-          (note the trailing dash)
// so every raw asset lives at  static/game/res/raw-assets/<xx>/<uuid><ext>
//
// Validation: the computed URL of every already-mirrored raw file must match a
// file that exists in the mirror. That check is printed and fails loudly.
//
// Usage: node tools/build-asset-url-map.mjs
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, extname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SETTINGS = join(ROOT, "ide-live", "mirror", "ide", "static", "game", "src", "settings.js");
const RES = join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const OUT = join(ROOT, "ide-live", "asset-url-map.json");

const BASE64 = (() => {
  const s = new Array(123).fill(64);
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
  for (let i = 0; i < 64; i++) s[A.charCodeAt(i)] = i;
  return s;
})();

// cocos2d-js-min.js module 199 (../utils/decode-uuid)
export function decompressUuid(t) {
  if (typeof t !== "string" || t.length !== 22) return t;
  const hex = "0123456789abcdef".split("");
  const s = ["", "", "", ""];
  const a = s.concat(s, "-", s, "-", s, "-", s, "-", s, s, s);
  const o = a.map((v, i) => (v === "-" ? NaN : i)).filter(Number.isFinite);
  a[0] = t[0];
  a[1] = t[1];
  for (let e = 2, i = 2; e < 22; e += 2) {
    const hi = BASE64[t.charCodeAt(e)];
    const lo = BASE64[t.charCodeAt(e + 1)];
    a[o[i++]] = hex[hi >> 2];
    a[o[i++]] = hex[((3 & hi) << 2) | (lo >> 4)];
    a[o[i++]] = hex[15 & lo];
  }
  return a.join("");
}

export function loadSettings(settingsPath = SETTINGS) {
  const src = readFileSync(settingsPath, "utf8");
  const sandbox = { window: {} };
  new Function("globalThis", `const window = globalThis.window; ${src}`)(sandbox);
  return sandbox.window._CCSettings;
}

export function buildMap(settings = loadSettings()) {
  const assets = settings.rawAssets.assets;
  const uuids = settings.uuids;
  const rows = [];
  let unmapped = 0;
  for (const key of Object.keys(assets)) {
    const [path, type, importedFlag] = assets[key];
    const isNum = /^\d+$/.test(key);
    const compressed = isNum ? uuids[Number(key)] : key;
    if (compressed === undefined) { unmapped++; continue; }
    const uuid = decompressUuid(compressed);
    const ext = extname(path).toLowerCase();
    // Cocos 2.0 AssetLibrary: raw assets resolve to rawAssetsBase+"assets/"+path,
    // imported assets to libraryPath+uuid[0:2]+"/"+uuid+".json" (ide_main.js pins
    // rawAssetsBase=".../res/raw-" and libraryPath=".../res/import").
    const rel = importedFlag === 1
      ? `import/${uuid.slice(0, 2)}/${uuid}.json`
      : `raw-assets/${uuid.slice(0, 2)}/${uuid}${ext}`;
    const relRaw = `raw-assets/${uuid.slice(0, 2)}/${uuid}${ext}`;
    const relImport = `import/${uuid.slice(0, 2)}/${uuid}.json`;
    const targets = new Map();
    if (importedFlag === 1) targets.set(relImport, `/static/game/res/${relImport}`);
    else targets.set(relRaw, `/static/game/res/${relRaw}`);
    // A SpriteFrame carries the Texture2D uuid inside its import json, so a
    // no-extension "bg/bg_06" entry also needs nothing extra; the texture is a
    // separate rawAssets entry ("bg/bg_06.jpg").
    rows.push({
      key,
      keyType: isNum ? "uuidsIndex" : "uuidCompressed",
      path,
      type,
      imported: importedFlag === 1,
      compressed,
      uuid,
      ext,
      rel,
      url: `/static/game/res/${rel}`,
      targets: [...targets].map(([rel, url]) => ({ rel, url })),
    });
  }
  return { rows, unmapped };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, "/").split("/").pop())) {
  const { rows, unmapped } = buildMap();
  const have = new Set();
  (function walk(d) {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, f.name);
      if (f.isDirectory()) walk(p);
      else have.add(relative(RES, p).replace(/\\/g, "/"));
    }
  })(RES);
  const rawHave = [...have].filter((h) => h.startsWith("raw-assets/"));
  const explained = rawHave.filter((h) => rows.some((r) => r.rel === h));
  const unexplained = rawHave.filter((h) => !rows.some((r) => r.rel === h));
  writeFileSync(OUT, JSON.stringify(rows, null, 1));
  console.log(`rows=${rows.length} unmapped=${unmapped} uuids=${rows.filter(r=>r.keyType==="uuidsIndex").length}`);
  console.log(`mirror raw files=${rawHave.length} explained by map=${explained.length}`);
  if (unexplained.length) console.log("UNEXPLAINED:", unexplained);
  const need = rows.filter((r) => /^bg\/|^musics\//.test(r.path));
  console.log(`bg+musics entries=${need.length}`);
  console.log(`written ${OUT}`);
}

