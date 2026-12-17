// Coverage audit v3: correct uuid decode (compressed -> hex -> dashed) and extension detection.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const RES = path.join("ide-live", "mirror", "ide", "static", "game", "res");
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join("ide-live","mirror","ide","static","game","src","settings.js"), "utf8"), ctx);
const S = ctx.window._CCSettings;

const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push({ tok, type: v[1] });
}

// index local files by dashed-basename
const idx = new Map();
for (const sub of ["import", "raw-assets"]) {
  const base = path.join(RES, sub);
  if (!fs.existsSync(base)) continue;
  for (const d of fs.readdirSync(base, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    for (const f of fs.readdirSync(path.join(base, d.name))) {
      const ext = path.extname(f), baseName = path.basename(f, ext);
      if (!idx.has(baseName)) idx.set(baseName, []);
      idx.get(baseName).push(sub + "/" + d.name + "/" + f);
    }
  }
}
console.log("local res files:", [...idx.values()].reduce((a, b) => a + b.length, 0));

const missing = []; let ok = 0;
const tmxPaths = [];
for (const [p, list] of Object.entries(byPath)) {
  for (const a of list) {
    const d = dash(decodeUuid(a.tok));
    const hits = idx.get(d);
    if (hits && hits.length) ok++;
    else missing.push({ path: p, uuid: d, tok: a.tok, type: a.type });
  }
}
console.log("declared asset paths:", Object.keys(byPath).length, "resolved:", ok, "MISSING:", missing.length);
const byPrefix = {}; for (const m of missing) { const k = m.path.split("/")[0]; byPrefix[k] = (byPrefix[k]||0)+1; }
console.log("missing by prefix:", JSON.stringify(byPrefix));
console.log("sample missing:", JSON.stringify(missing.slice(0, 15), null, 1));
fs.writeFileSync("evidence/99-ship-focus/asset-coverage.json", JSON.stringify({ declared: Object.keys(byPath).length, resolved: ok, missing: missing.length, byPrefix, missingList: missing }, null, 1));
