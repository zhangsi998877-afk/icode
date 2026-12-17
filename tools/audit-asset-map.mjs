// Audit the capture manifest (asset-url-map.json) against what is actually on disk.
import fs from "node:fs";
import path from "node:path";

const map = JSON.parse(fs.readFileSync("ide-live/asset-url-map.json", "utf8"));
const RES = "ide-live/mirror/ide/static/game/res";
const rows = [];
for (const k of Object.keys(map)) {
  const e = map[k];
  const rel = e.rel || (e.targets && e.targets[0] && e.targets[0].rel);
  if (!rel) continue;
  const local = path.join(RES, rel.replace(/\//g, path.sep));
  rows.push({ key: k, path: e.path, type: e.type, rel, ext: e.ext, imported: e.imported, exists: fs.existsSync(local), local });
}
const missing = rows.filter((r) => !r.exists);
console.log("manifest entries:", rows.length, " missing on disk:", missing.length);
const byDir = {};
for (const m of missing) {
  const d = path.dirname(m.rel);
  (byDir[d] ||= []).push(m);
}
for (const [d, list] of Object.entries(byDir)) {
  console.log("--- " + d + "  (" + list.length + ")");
  list.slice(0, 20).forEach((m) => console.log("   " + m.rel + "   path=" + m.path + " type=" + m.type));
  if (list.length > 20) console.log("   ... +" + (list.length - 20));
}
