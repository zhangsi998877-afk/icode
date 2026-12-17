const fs = require("fs");

// ---- 1. app/ide.js : maxLevelOf() must honour the playable stage list
let ide = fs.readFileSync("app/ide.js", "utf8");
const oldMax = `function maxLevelOf(gameId) {
  const cfg = gameConfig(gameId);
  if (cfg && cfg.Mars_MarsSheetData) {
    const ids = Object.keys(cfg.Mars_MarsSheetData).map(Number).filter(Number.isFinite);
    if (ids.length) return Math.max(...ids);
  }
  return 120;
}`;
const newMax = `// How many levels a track REALLY has.
//
// Mars_MarsSheetData holds one level *definition* per number, but the IDE only
// offers the levels that have a stage behind them (Mars_StageData). For every
// published track the two agree - except 26116611, whose sheet defines 60
// levels while only 30 have a stage. Counting the sheet there offered 30
// levels that can never load: the student picks one and the game area stays
// empty. The playable count is the stage list, capped by the sheet.
function maxLevelOf(gameId) {
  const cfg = gameConfig(gameId);
  if (!cfg) return 120;
  const sheet = cfg.Mars_MarsSheetData || {};
  const sheetIds = Object.keys(sheet).map(Number).filter(Number.isFinite);
  const sheetMax = sheetIds.length ? Math.max(...sheetIds) : 0;
  const stages = cfg.Mars_StageData || {};
  let stageMax = 0;
  for (const s of Object.values(stages)) {
    for (const raw of String(s.levelIds == null ? "" : s.levelIds).split(",")) {
      const n = parseInt(raw, 10);
      if (Number.isFinite(n) && n > stageMax) stageMax = n;
    }
  }
  if (stageMax > 0) return Math.min(sheetMax || stageMax, stageMax);
  return sheetMax || 120;
}`;
if (!ide.includes(oldMax)) { console.error("ide.js: maxLevelOf block not found"); process.exit(1); }
ide = ide.replace(oldMax, newMax);
fs.writeFileSync("app/ide.js", ide);
console.log("patched app/ide.js maxLevelOf");

// ---- 2. tools/build-catalog.mjs : levelInfo() must use the same rule
let cat = fs.readFileSync("tools/build-catalog.mjs", "utf8");
const oldInfo = `  const sheet = cfg.Mars_MarsSheetData || {};
  const ids = Object.keys(sheet).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!ids.length) return null;
  const stages = [...new Set(Object.values(sheet).map((l) => l.rawLevel).filter((v) => v != null))];
  return { levelCount: ids.length, firstLevel: ids[0], lastLevel: ids[ids.length - 1], stages: stages.length };`;
const newInfo = `  const sheet = cfg.Mars_MarsSheetData || {};
  const ids = Object.keys(sheet).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!ids.length) return null;
  // A track only offers the levels that have a stage behind them: the IDE builds
  // its level picker from Mars_StageData. 26116611 defines 60 levels in the
  // sheet but stages only 30, and levels 31-60 never load. Counting the sheet
  // would advertise 30 dead levels in the portal.
  const stageData = cfg.Mars_StageData || {};
  let stageMax = 0;
  for (const s of Object.values(stageData)) {
    for (const raw of String(s.levelIds == null ? "" : s.levelIds).split(",")) {
      const n = parseInt(raw, 10);
      if (Number.isFinite(n) && n > stageMax) stageMax = n;
    }
  }
  const playable = stageMax > 0 ? Math.min(ids[ids.length - 1], stageMax) : ids[ids.length - 1];
  const playableIds = ids.filter((n) => n <= playable);
  const stages = [...new Set(Object.values(sheet).filter((l) => Number(l.levelid) <= playable).map((l) => l.rawLevel).filter((v) => v != null))];
  return { levelCount: playableIds.length, firstLevel: playableIds[0], lastLevel: playableIds[playableIds.length - 1], stages: stages.length, sheetLevels: ids.length };`;
if (!cat.includes(oldInfo)) { console.error("build-catalog.mjs: levelInfo block not found"); process.exit(1); }
cat = cat.replace(oldInfo, newInfo);
fs.writeFileSync("tools/build-catalog.mjs", cat);
console.log("patched tools/build-catalog.mjs levelInfo");
