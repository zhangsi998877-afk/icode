// Level audit: every level of every catalog track must map to a TiledMap that exists locally.
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js", "utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) { const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
const RES = path.join("ide-live", "mirror", "ide", "static", "game", "res");
const localHas = (uuid) => {
  const d = dash(decodeUuid(uuid));
  return fs.existsSync(path.join(RES, "import", d.slice(0,2), d + ".json")) || fs.existsSync(path.join(RES, "raw-assets", d.slice(0,2), d + ".tmx"));
};

const catalog = JSON.parse(fs.readFileSync("app/data/catalog.json", "utf8"));
const report = { tracks: [], totalLevels: 0, missing: [], unknownGameConfig: [] };
for (const t of catalog.tracks) {
  const cfgFile = path.join("ide-live", "gameconfig", t.gameId + ".json");
  if (!fs.existsSync(cfgFile)) { report.unknownGameConfig.push({ gameId: t.gameId, name: t.aliasName }); continue; }
  const g = JSON.parse(fs.readFileSync(cfgFile, "utf8"));
  const d = g.data || g;
  // every "sheet" table holds one row per level
  const sheetKey = Object.keys(d).find(k => /SheetData$/.test(k)) || Object.keys(d).find(k => /StageData$/.test(k));
  const sheet = d[sheetKey] || {};
  let ok = 0, bad = 0, missingTmx = 0, unmapped = 0;
  for (let lv = 1; lv <= t.levelCount; lv++) {
    const row = sheet[String(lv)];
    if (!row) { unmapped++; report.missing.push({ gameId: t.gameId, level: lv, why: "no sheet row" }); continue; }
    const raw = row.rawLevel || row.stageId || row.raw;
    const cand = ["map/stage_" + raw + ".tmx", "map/Course_" + raw + ".tmx"];
    const found = cand.find(c => byPath[c]);
    if (!found) { missingTmx++; report.missing.push({ gameId: t.gameId, level: lv, raw, why: "no tmx in settings" }); continue; }
    if (!localHas(byPath[found][0])) { missingTmx++; report.missing.push({ gameId: t.gameId, level: lv, raw, why: "tmx not mirrored" }); continue; }
    ok++;
  }
  report.totalLevels += t.levelCount;
  report.tracks.push({ gameId: t.gameId, name: t.aliasName, levels: t.levelCount, sheetKey, ok, bad, missingTmx, unmapped });
  console.log(String(t.gameId).padEnd(10), (t.aliasName||"").padEnd(14), "levels", String(t.levelCount).padStart(4), "ok", String(ok).padStart(4), "missingTmx", missingTmx, "unmapped", unmapped);
}
console.log("\nTOTAL levels", report.totalLevels, "problems", report.missing.length, "tracks without GameConfig", report.unknownGameConfig.length);
fs.writeFileSync("evidence/99-ship-focus/level-asset-audit.json", JSON.stringify(report, null, 1));
