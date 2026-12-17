import { readFileSync, writeFileSync } from "node:fs";
const p = "D:/kaifa_stu/icode/app/ide.js";
let s = readFileSync(p, "utf8");
const b = s;
s = s.replace(
  '  const sid = parseCookies(req).SESSION || parseCookies(req).session;',
  '  const jar = parseCookies(req);\n  const sid = jar.icode_local_sid || jar.SESSION || jar.session;'
);
// persist the mode reported at game start so queryUserGameInfo can echo it back
s = s.replace(
  '      const gameId = realGameId();\n      const maxLevel = maxLevelOf(gameId);\n      const run = runState(gameId, userKey);\n      // A fresh run starts at level 1; resuming continues from the saved level.\n      if (!run.levelId) run.levelId = 1;',
  '      const gameId = realGameId();\n      const maxLevel = maxLevelOf(gameId);\n      const run = runState(gameId, userKey);\n      // A fresh run starts at level 1; resuming continues from the saved level.\n      if (!run.levelId) run.levelId = 1;\n      if (params.mode !== undefined) run.mode = Number(params.mode) || 0;'
);
if (s === b) throw new Error("no change");
writeFileSync(p, s);
console.log("ok");
