// How many levels does a track ACTUALLY have?
//
// The IDE builds its level picker from Mars_StageData (one entry per playable
// stage). The level *definitions* live in Mars_MarsSheetData, and for most
// tracks the two counts agree. Where they do not, the sheet can promise levels
// that have no stage behind them: the portal lists them, the student can pick
// them, and the game area stays empty.
//
// This tool reports THREE numbers per track and never blurs them:
//   sheetLevels    - what Mars_MarsSheetData defines
//   playable       - what Mars_StageData actually can be loaded  (the truth)
//   catalogLevels  - what the local portal advertises            (must equal playable)
// A track is a LOCAL BUG only when the catalogue disagrees with `playable`.
// A sheet/playable disagreement is an UPSTREAM property of the production
// data (production cannot load those levels either) and is reported as info.
import fs from "node:fs";
import path from "node:path";

const DIR = path.join("ide-live", "gameconfig");
let catalog = new Map();
try {
  const cat = JSON.parse(fs.readFileSync(path.join("app", "data", "catalog.json"), "utf8"));
  for (const t of cat.tracks || []) catalog.set(String(t.gameId), Number(t.levelCount) || 0);
} catch (e) { /* catalogue missing: skip that column */ }

const rows = [];
for (const f of fs.readdirSync(DIR).filter(x => x.endsWith(".json"))) {
  const gameId = f.replace(".json", "");
  let g; try { g = JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")); } catch { continue; }
  const g2 = g.data || g;
  const sheetKey = Object.keys(g2).find(k => /SheetData$/.test(k));
  const sheet = g2[sheetKey] || {};
  const stageKey = Object.keys(g2).find(k => /StageData$/.test(k));
  const stage = g2[stageKey] || {};
  const sheetLevels = Object.keys(sheet).map(Number).filter(Number.isFinite);
  const stageIds = Object.keys(stage).map(Number).filter(Number.isFinite);
  const stageMax = stageIds.length ? Math.max(...stageIds) : 0;
  const sheetMax = sheetLevels.length ? Math.max(...sheetLevels) : 0;
  // stage entries can bundle several level ids ("levelIds":"3,4")
  let stageLevelIds = 0;
  for (const s of Object.values(stage)) {
    const ids = String(s.levelIds || "").split(",").map(x => parseInt(x, 10)).filter(Number.isFinite);
    stageLevelIds = Math.max(stageLevelIds, ...ids, 0);
  }
  const playable = Math.min(sheetMax, stageLevelIds || stageMax);
  rows.push({
    gameId, sheetLevels: sheetMax, stageCount: stageIds.length, stageMax, stageLevelIds,
    playable,
    catalogLevels: catalog.has(String(gameId)) ? catalog.get(String(gameId)) : null,
    upstreamSheetOverstates: sheetMax !== playable,
  });
}
rows.sort((a, b) => String(a.gameId).localeCompare(String(b.gameId)));
const localBugs = rows.filter(r => r.catalogLevels !== null && r.catalogLevels !== r.playable);
const upstream = rows.filter(r => r.upstreamSheetOverstates);
fs.mkdirSync("evidence/120-level-counts", { recursive: true });
fs.writeFileSync("evidence/120-level-counts/level-counts.json", JSON.stringify({
  generatedAt: new Date().toISOString(), tracks: rows.length,
  localCatalogBugs: localBugs.length, upstreamSheetDiscrepancies: upstream.length,
  localBugs, upstream, rows,
}, null, 1));
console.log("gameId   sheet  stageCnt  stageMax  stageLvls  playable  catalog  status");
for (const r of rows) {
  const bad = r.catalogLevels !== null && r.catalogLevels !== r.playable;
  const up = r.upstreamSheetOverstates;
  console.log(String(r.gameId).padEnd(8), String(r.sheetLevels).padStart(5), String(r.stageCount).padStart(8),
    String(r.stageMax).padStart(9), String(r.stageLevelIds).padStart(10), String(r.playable).padStart(8),
    String(r.catalogLevels === null ? "-" : r.catalogLevels).padStart(8),
    bad ? "  <== LOCAL BUG" : up ? "  (upstream: sheet overstates, not loadable online either)" : "");
}
console.log("");
console.log("tracks:", rows.length, "| local catalogue bugs:", localBugs.length, "| upstream sheet discrepancies:", upstream.length);
console.log("total playable levels:", rows.reduce((s, r) => s + r.playable, 0),
            "| total advertised by catalogue:", rows.reduce((s, r) => s + (r.catalogLevels || 0), 0));
if (localBugs.length) console.log("LOCAL BUGS:", localBugs.map(r => `${r.gameId}(catalog=${r.catalogLevels},playable=${r.playable})`).join(" "));
if (upstream.length) console.log("UPSTREAM (production cannot load these either):", upstream.map(r => `${r.gameId}(sheet=${r.sheetLevels},playable=${r.playable})`).join(" "));
