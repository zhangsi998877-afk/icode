// Builds app/data/catalog.json - the practice-only training catalog.
//
// Source of truth:
//   * app/data/live/channels.json - every competition/practice channel and its
//     eventGames[] entries (gameId, mode, aliasName, minGrade, maxGrade).
//   * ide-live/gameconfig/<gameId>.json - the real level bodies; the level count and
//     the set of stage maps each game needs come from here.
//   * app/data/knowledge.json - the official knowledge outline per group.
//
// Nothing here talks to the network: it only reshapes data already mirrored locally,
// so the catalog is reproducible and auditable.
//
// Usage: node tools/build-catalog.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => JSON.parse(readFileSync(join(ROOT, p), "utf8"));
const channels = read("app/data/live/channels.json");
const knowledge = read("app/data/knowledge.json");

const CFG = read("app/config.json");
const IDE_PORT = CFG.ide?.port || 8081;
const PRACTICE_CHANNEL = CFG.practice?.practiceChannel || "learn_2026";
const IDE_ORIGIN = `http://127.0.0.1:${IDE_PORT}`;

const LANGUAGES = [
  { mode: 0, key: "blockly", label: "图形化", short: "图形化" },
  { mode: 1, key: "python", label: "Python", short: "Python" },
  { mode: 2, key: "cpp", label: "C++", short: "C++" },
];
const langOf = (mode) => LANGUAGES.find((l) => l.mode === mode) || LANGUAGES[0];

// Canonical grade bands per language. A game is filed into the band that fully
// contains its [minGrade, maxGrade] window; grade 0 marks the open/teacher tracks.
const BANDS = {
  blockly: [
    { key: "blockly-beginner", label: "图形化初级组", gradeMin: 1, gradeMax: 3, knowledge: "图形化初级组" },
    { key: "blockly-advanced", label: "图形化高级组", gradeMin: 4, gradeMax: 6, knowledge: "图形化高级组" },
    { key: "blockly-teacher", label: "图形化教师/通用组", gradeMin: 0, gradeMax: 12, knowledge: "图形化高级组" },
  ],
  python: [
    { key: "python-beginner", label: "Python初级组", gradeMin: 1, gradeMax: 6, knowledge: "Python初级组" },
    { key: "python-advanced", label: "Python高级组", gradeMin: 7, gradeMax: 12, knowledge: "Python高级组" },
    { key: "python-teacher", label: "Python教师/通用组", gradeMin: 0, gradeMax: 12, knowledge: "Python高级组" },
  ],
  cpp: [
    { key: "cpp-beginner", label: "C++初级组", gradeMin: 1, gradeMax: 6, knowledge: null },
    { key: "cpp-advanced", label: "C++高级组", gradeMin: 7, gradeMax: 12, knowledge: null },
  ],
};

function levelInfo(gameId) {
  const file = join(ROOT, "ide-live", "gameconfig", `${gameId}.json`);
  if (!existsSync(file)) return null;
  let cfg;
  try { cfg = JSON.parse(readFileSync(file, "utf8")); } catch { return null; }
  const sheet = cfg.Mars_MarsSheetData || {};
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
  return { levelCount: playableIds.length, firstLevel: playableIds[0], lastLevel: playableIds[playableIds.length - 1], stages: stages.length, sheetLevels: ids.length };
}

// ---- collect every game we actually have a GameConfig for
const tracks = [];
for (const [channel, c] of Object.entries(channels)) {
  for (const g of c.eventGames || []) {
    const info = levelInfo(g.gameId);
    if (!info) continue; // no mirrored GameConfig -> not playable offline
    const lang = langOf(g.mode);
    const bands = BANDS[lang.key];
    let band = null;
    if (Number(g.minGrade) <= 0) band = bands.find((b) => b.key.endsWith("-teacher"));
    if (!band) band = bands.find((b) => Number(g.minGrade) >= b.gradeMin && Number(g.maxGrade) <= b.gradeMax);
    if (!band) band = bands.find((b) => b.key.endsWith("-teacher")) || bands[bands.length - 1];
    tracks.push({
      gameId: Number(g.gameId),
      mode: Number(g.mode),
      language: lang.key,
      languageLabel: lang.label,
      groupKey: band.key,
      groupLabel: band.label,
      knowledgeKey: band.knowledge,
      gradeMin: Number(g.minGrade),
      gradeMax: Number(g.maxGrade),
      channel,
      eventCode: String(c.eventCode),
      eventTitle: c.eventTitle,
      aliasName: g.aliasName,
      isTrainingPlatform: Number(c.eventType) === 3,
      // Every mirrored track boots from a direct deep-link offline now that
      // game/queryGameInfo answers with the real production payload for all of them
      // (app/start.js reads ide-live/gameinfo.json). Previously only the practice
      // channel was marked playable, because competition channels used to hard-navigate
      // to //home-host/index and eject the student. That is fixed, so finals/global/
      // teacher tracks are playable too -- which is also what makes every 组别
      // (including the teacher groups, whose playableTrackIds used to be empty)
      // enterable. Verified by tools/verify-catalog-tracks.mjs sweeping all 41 tracks.
      playable: true,
      ...info,
      ideUrl: `${IDE_ORIGIN}/?highLevel=1&mode=${g.mode}&game=${g.gameId}&channel=${encodeURIComponent(channel)}`,
    });
  }
}
tracks.sort((a, b) => a.gameId - b.gameId);

// ---- roll tracks up into groups
const groups = [];
for (const lang of LANGUAGES) {
  for (const band of BANDS[lang.key]) {
    const members = tracks.filter((t) => t.groupKey === band.key);
    if (!members.length) continue;
    // Primary = the training-platform track (learn_2026 and friends) with the most
    // levels; fall back to whichever track has the most levels.
    members.sort((a, b) => {
      // Prefer the dedicated training platform (learn_2026), then any training channel,
      // then simply the richest track. Keeps every group's recommended track canonical.
      const ra = a.channel === PRACTICE_CHANNEL ? 0 : a.isTrainingPlatform ? 1 : 2;
      const rb = b.channel === PRACTICE_CHANNEL ? 0 : b.isTrainingPlatform ? 1 : 2;
      if (ra !== rb) return ra - rb;
      if (a.levelCount !== b.levelCount) return b.levelCount - a.levelCount;
      return a.gameId - b.gameId;
    });
    const knowledgeIdx = band.knowledge != null ? (knowledge.aliasMap[band.knowledge] ?? null) : null;
    const playable = members.filter((m) => m.playable);
    groups.push({
      key: band.key,
      language: lang.key,
      languageLabel: lang.label,
      mode: lang.mode,
      label: band.label,
      gradeMin: band.gradeMin,
      gradeMax: band.gradeMax,
      primaryTrackId: (playable[0] || members[0]).gameId,
      trackIds: members.map((m) => m.gameId),
      playableTrackIds: playable.map((m) => m.gameId),
      playableLevels: playable.reduce((n, m) => n + m.levelCount, 0),
      totalLevels: members.reduce((n, m) => n + m.levelCount, 0),
      knowledgeIndex: knowledgeIdx,
      isOpen: band.gradeMin === 0,
    });
  }
}

const playableTracks = tracks.filter((t) => t.playable);
const totals = {
  tracks: tracks.length,
  playableTracks: playableTracks.length,
  archivedTracks: tracks.length - playableTracks.length,
  groups: groups.length,
  playableGroups: groups.filter((g) => g.playableTrackIds.length).length,
  totalLevels: tracks.reduce((n, t) => n + t.levelCount, 0),
  playableLevels: playableTracks.reduce((n, t) => n + t.levelCount, 0),
  languages: LANGUAGES.length,
};

const catalog = {
  generatedAt: new Date().toISOString(),
  source: "app/data/live/channels.json + ide-live/gameconfig/*.json + app/data/knowledge.json",
  languages: LANGUAGES,
  bands: BANDS,
  groups,
  tracks,
  totals,
  knowledgeOutline: knowledge.knowledgeData,
  knowledgeAlias: knowledge.aliasMap,
};

const out = join(ROOT, "app", "data", "catalog.json");
writeFileSync(out, JSON.stringify(catalog, null, 1));
console.log("wrote", out);
console.log("tracks=%d groups=%d totalLevels=%d", totals.tracks, totals.groups, totals.totalLevels);
for (const g of groups) {
  console.log(
    `  ${g.key.padEnd(18)} ${g.label.padEnd(16)} primary=${g.primaryTrackId} tracks=${g.trackIds.length} levels=${g.totalLevels} knowledge=${g.knowledgeIndex}`,
  );
}
