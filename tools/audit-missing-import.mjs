import fs from "node:fs";
import path from "node:path";
const map = JSON.parse(fs.readFileSync("ide-live/asset-url-map.json", "utf8"));
const RES = "ide-live/mirror/ide/static/game/res";
const miss = [];
for (const k of Object.keys(map)) {
  const e = map[k];
  const rel = e.rel || (e.targets && e.targets[0] && e.targets[0].rel);
  if (!rel || !rel.startsWith("import/")) continue;
  if (!fs.existsSync(path.join(RES, rel.split("/").join(path.sep)))) {
    miss.push({ rel, path: e.path, type: e.type, uuid: e.uuid, compressed: e.compressed, imported: e.imported, ext: e.ext });
  }
}
console.log("missing import entries:", miss.length);
const byType = {};
for (const m of miss) (byType[m.type] ||= []).push(m);
for (const [t, list] of Object.entries(byType)) {
  console.log("--- type " + t + " (" + list.length + ")");
  list.forEach((m) => console.log("   " + m.path.padEnd(34) + " " + m.rel + (m.ext ? "  ext=" + m.ext : "")));
}
fs.writeFileSync("evidence/80-classroom/missing-import.json", JSON.stringify(miss, null, 2));
