// Live spot-check of the Dev's support OUTSIDE the six headline tracks.
// The static audit says no Dev floats anywhere in the 2400 levels; this proves
// the same thing through the real engine on a spread of levels from the tracks
// that had never been pixel-checked before.
import { spawnSync } from "node:child_process";

const audit = JSON.parse((await import("node:fs")).readFileSync("evidence/100-standing-audit/level-support-audit.json", "utf8"));
const done = new Set(["26117701", "26117702", "26117711", "26117712", "26117721", "26117722"]);
const picks = [];
for (const t of audit.tracks) {
  if (done.has(String(t.gameId))) continue;
  picks.push({ gameId: String(t.gameId), level: 1 + Math.floor(t.levels / 2) });
}
const step = Math.max(1, Math.ceil(picks.length / 12));
const sample = picks.filter((_, i) => i % step === 0).slice(0, 12);
console.log("spot-checking", sample.length, "levels from", new Set(sample.map((p) => p.gameId)).size, "non-headline tracks");
for (const p of sample) {
  const r = spawnSync(process.execPath, ["tools/verify-dev-grounding.mjs", p.gameId, String(p.level)], { encoding: "utf8" });
  const line = (r.stdout || "").split(/\r?\n/).filter((l) => /supportGap|floating|ok/.test(l)).join(" ");
  console.log(" ", p.gameId, "L" + p.level, "->", (line || (r.stdout || "").trim().split(/\r?\n/).pop() || "").slice(0, 200));
}
