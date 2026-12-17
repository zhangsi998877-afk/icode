// Drive the pixel-level Dev-grounding verifier over the main tracks and merge
// the per-track reports into one summary.
import { spawnSync } from "node:child_process";
import fs from "node:fs"; import path from "node:path";

const TRACKS = (process.argv[2] || "26117701,26117702,26117711,26117712,26117721,26117722").split(",");
// one controlled level every dozen - each control reloads the level, so it is
// deliberately sparse
const CONTROLS = [1, 13, 25, 37, 49, 61, 73, 85, 97, 109, 120].join(",");
const OUT = path.join("evidence", "102-dev-grounding");
fs.mkdirSync(OUT, { recursive: true });

const all = [];
for (const game of TRACKS) {
  console.log(`[${new Date().toISOString().slice(11, 19)}] === track ${game}`);
  const r = spawnSync(process.execPath, ["tools/verify-dev-grounding.mjs", game], {
    env: { ...process.env, GROUND_CONTROLS: CONTROLS },
    stdio: "inherit",
  });
  if (r.status !== 0) console.log("track failed", game, r.status);
  const p = path.join(OUT, `ground-${game}`, "report-all.json");
  if (!fs.existsSync(p)) continue;
  const rep = JSON.parse(fs.readFileSync(p, "utf8"));
  for (const s of rep.results) all.push({ gameId: game, ...s });
  fs.writeFileSync(path.join(OUT, `grounding-all.json`), JSON.stringify({ tracks: TRACKS, results: all }, null, 1));
}

const bad = all.filter((r) => !r.ok);
const floating = all.filter((r) => r.floating);
const unmeasurable = all.filter((r) => r.unmeasurable);
const gaps = all.map((r) => r.supportGap).filter((g) => g !== null && g !== undefined).sort((a, b) => a - b);
const ctl = all.filter((r) => r.control);
const ctlValid = ctl.filter((r) => r.control.valid);
const ctlGrew = ctlValid.filter((r) => r.control.grew);
const summary = {
  tracks: TRACKS, totalLevels: all.length, notOk: bad.length,
  floating: floating.length, unmeasurable: unmeasurable.length,
  gapMin: gaps[0], gapMedian: gaps[gaps.length >> 1], gapMax: gaps[gaps.length - 1],
  devMinPixels: Math.min(...all.map((r) => r.devPixels || 0)),
  controlsRun: ctl.length, controlsValid: ctlValid.length, controlsGrew: ctlGrew.length,
  bad: bad.map((b) => ({ gameId: b.gameId, level: b.level, issues: b.issues })),
};
fs.writeFileSync(path.join(OUT, "grounding-summary.json"), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log("GROUNDING SWEEP DONE");
