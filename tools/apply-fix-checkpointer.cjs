// Patch 2 (app/ide.js): checkPointer/getCheckPointer must answer with the level the IDE
// actually asked for (`currentPointer`).
//
// The IDE's level-select calls checkPonit(pointer) -> POST checkPointer/getCheckPointer
// {currentPointer: pointer} and then renders whatever stageId comes back:
//     window.bridge.go(pointer, parseInt(resp.stageId), resp)
// go() stores `pointer` as curStageId (which is what the "N / 120" header reads, because
// curLevelText = getCurrentLevelData(curStageId).levelid) but hands `stageId` to
// enterStage(), which is what actually rebuilds the map. When the two disagree the header
// shows the level the student picked while the canvas keeps rendering the old map.
//
// The mirror used to ignore currentPointer and always answer with the saved run.levelId,
// so every level in the 120-level map showed the level-1 maze under a correct-looking
// header. Production honours currentPointer (that is exactly what makes "下一关" advance),
// so the mirror must too. Answering a different level also never marks anything cleared:
// only game/updateGameInfo with isClear===1 advances the saved pointer.
const fs = require("node:fs");
const p = "app/ide.js";
let s = fs.readFileSync(p, "utf8");
const before = s;

const old = `    case "checkPointer/getCheckPointer": {
      // Entering a level. The IDE only accepts code 83/87 here and reads the level to load
      // from data.levelId / data.stageId, so this must reflect the account's real position.
      const gameId = realGameId();
      const run = runState(gameId, userKey);
      const levelId = run.levelId || 1;
      return {
        code: 87,
        data: {
          fromDb: true,
          gameId,
          id: 100000 + gameId,
          isClear: run.isClear,
          levelId,`;

const neu = `    case "checkPointer/getCheckPointer": {
      // Entering a level. The IDE only accepts code 83/87 here and reads the level to load
      // from data.levelId / data.stageId. The IDE sends the level it wants in currentPointer
      // (the map chip, or selectedPoint+1 for 下一关), so honour it -- mapping it through the
      // track's real stage table -- otherwise the header and the canvas disagree.
      const gameId = realGameId();
      const run = runState(gameId, userKey);
      const cfg = gameConfig(gameId);
      const maxLevel = maxLevelOf(gameId);
      const asked = Number(params.currentPointer);
      let levelId = Number.isFinite(asked) && asked >= 1
        ? Math.min(Math.trunc(asked), maxLevel)
        : (run.levelId || 1);
      let stageId = levelId;
      const stage = cfg && cfg.Mars_StageData && cfg.Mars_StageData[String(levelId)];
      if (stage && stage.stageId != null && Number.isFinite(Number(stage.stageId))) {
        stageId = Number(stage.stageId);
      }
      return {
        code: 87,
        data: {
          fromDb: true,
          gameId,
          id: 100000 + gameId,
          isClear: run.isClear,
          levelId,`;

if (!s.includes(old)) throw new Error("anchor (getCheckPointer head) not found");
s = s.replace(old, neu);

const old2 = `          mode: Number(params.mode) || run.mode || 0,
          optimizeLine: 0,
          optimizeSteps: 0,
          score: run.score,
          stageId: String(levelId),`;
const neu2 = `          mode: Number(params.mode) || run.mode || 0,
          optimizeLine: 0,
          optimizeSteps: 0,
          score: run.score,
          stageId: String(stageId),`;
if (!s.includes(old2)) throw new Error("anchor (stageId) not found");
s = s.replace(old2, neu2);

if (s === before) throw new Error("no change");
fs.writeFileSync(p, s);
console.log("app/ide.js getCheckPointer patched");
