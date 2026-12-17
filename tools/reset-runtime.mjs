// Reset runtime state to a pristine classroom baseline:
//   - keep only the 3 real accounts (10001, 10002, 9000003)
//   - drop every throwaway verification account + its session + its progress
//   - give the real student a pristine run (level 1, 0 star, 0 cleared) on every track
//
//   node tools/reset-runtime.mjs --keep-progress
//
// --keep-progress keeps the real student's own progress and editor drafts and only
// removes the throwaway verification accounts. Use it when the teacher wants a clean
// roster without throwing away what the class already earned.
import fs from "node:fs";

const KEEP = new Set([10001, 10002, 9000003]);
const STUDENT = 9000003;
const KEEP_PROGRESS = process.argv.includes("--keep-progress");
// pristine run shape, matching app/ide.js ensureRun()
const pristine = (gameId) => ({ gameId, levelId: 1, star: 0, score: 0, isClear: 0, isPassAllLevel: 0, history: {} });
// every track the student can practise: 6 core + the shared Blockly track
const GAMES = [26117701, 26117702, 26117711, 26117712, 26117721, 26117722, 24098701];

// ---- runtime.json ----
const rt = JSON.parse(fs.readFileSync("app/data/runtime.json", "utf8"));
const before = rt.users.length;
rt.users = rt.users.filter((u) => KEEP.has(Number(u.userId)));
rt.eventUsers = (rt.eventUsers || []).filter((u) => KEEP.has(Number(u.userId || u)));
const sess = {};
for (const [sid, s] of Object.entries(rt.sessions || {})) if (KEEP.has(Number(s.userId))) sess[sid] = s;
rt.sessions = sess;
rt.counters = { ...(rt.counters || {}), userId: STUDENT }; // next registration gets 6223707
fs.writeFileSync("app/data/runtime.json", JSON.stringify(rt, null, 2));
console.log(`runtime.json  users ${before} -> ${rt.users.length}; eventUsers -> ${rt.eventUsers.length}; sessions -> ${Object.keys(rt.sessions).length}; nextUserId=${rt.counters.userId}`);

// ---- ide-progress.json ----
const pp = JSON.parse(fs.readFileSync("app/data/ide-progress.json", "utf8"));
if (KEEP_PROGRESS) {
  const runs = {};
  for (const [k, v] of Object.entries(pp.runs || {})) {
    const owner = Number(k.split("::")[1]);
    if (KEEP.has(owner)) runs[k] = v;
  }
  pp.runs = runs;
  fs.writeFileSync("app/data/ide-progress.json", JSON.stringify(pp, null, 2));
  console.log(`ide-progress.json  runs -> ${Object.keys(runs).length} (kept the real accounts' own progress)`);
} else {
  const runs = {};
  for (const g of GAMES) runs[`${g}::${STUDENT}`] = pristine(g);
  pp.runs = runs;
  fs.writeFileSync("app/data/ide-progress.json", JSON.stringify(pp, null, 2));
  console.log(`ide-progress.json  runs -> ${Object.keys(runs).length} pristine student runs; student keys kept only`);
}

// ---- ide-drafts.json (per-account editor drafts) ----
const dp = "app/data/ide-drafts.json";
if (KEEP_PROGRESS) {
  const cur = JSON.parse(fs.readFileSync(dp, "utf8"));
  const drafts = {};
  for (const [k, v] of Object.entries(cur.drafts || {})) {
    const owner = Number(String(k).split("::")[3]);
    if (KEEP.has(owner)) drafts[k] = v;
  }
  fs.writeFileSync(dp, JSON.stringify({ drafts }, null, 2));
  console.log(`ide-drafts.json   drafts -> ${Object.keys(drafts).length} (kept the real accounts' own drafts)`);
} else {
  fs.writeFileSync(dp, JSON.stringify({ drafts: {} }, null, 2));
  console.log("ide-drafts.json   drafts -> {} (all test/verification drafts cleared)");
}
console.log("kept userIds:", rt.users.map((u) => u.userId).join(", "));
