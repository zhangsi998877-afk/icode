// Merge every per-track sweep report into one authoritative report-all.json.
//
// A track can be measured in pieces: a full sweep (report-all.json) plus
// re-measurements of single levels (report-L040.json). The catalogue summary
// must see the newest measurement of every level, otherwise a level that was
// re-measured and passed still looks broken.
//
// Two guards keep stale rows from coming back:
//   * a level beyond the track's real level count is dropped - the track used to
//     advertise 60 levels while only 30 were playable, and the phantom rows 31..60
//     kept a "ship paints nothing" ghost alive forever;
//   * when the same level appears in several files, the newest file wins.
import fs from "node:fs";
import path from "node:path";

const BASE = path.join("evidence", "100-standing-audit");
let LEVEL_COUNT = new Map();
try {
  const cat = JSON.parse(fs.readFileSync(path.join("app", "data", "catalog.json"), "utf8"));
  for (const t of cat.tracks || []) LEVEL_COUNT.set(String(t.gameId), Number(t.levelCount) || 0);
} catch (e) { /* no catalogue: keep every measured level */ }

const out = [];
for (const dir of fs.readdirSync(BASE).filter(d => d.startsWith("sweep-"))) {
  const g = dir.replace("sweep-", "");
  const full = path.join(BASE, dir, "report-all.json");
  if (!fs.existsSync(full)) continue;
  const max = LEVEL_COUNT.get(String(g)) || Infinity;
  const merged = new Map();
  const load = (file) => { try { return (JSON.parse(fs.readFileSync(file, "utf8")).results || []); } catch { return []; } };
  const parts = fs.readdirSync(path.join(BASE, dir)).filter(f => /^report-L.*\.json$/.test(f));
  // report-all.json first, then the parts: a part is a newer, targeted re-measure
  // of specific levels and therefore wins over the older bulk file.
  for (const r of load(full)) if (r.level <= max) merged.set(r.level, r);
  for (const p of parts) for (const r of load(path.join(BASE, dir, p))) if (r.level <= max) merged.set(r.level, r);
  const results = [...merged.values()].sort((a, b) => a.level - b.level);
  fs.writeFileSync(full, JSON.stringify({ gameId: g, levels: results.length, results }, null, 1));
  const bad = results.filter(r => (r.issues || []).length);
  out.push({ gameId: g, levels: results.length, bad: bad.length, badLevels: bad.map(r => "L" + r.level) });
}
out.sort((a, b) => String(a.gameId).localeCompare(String(b.gameId)));
fs.mkdirSync(path.join("evidence", "116-sweep-summary"), { recursive: true });
fs.writeFileSync(path.join("evidence", "116-sweep-summary", "merged-reports.json"), JSON.stringify(out, null, 1));
for (const r of out) if (r.bad) console.log(r.gameId, "levels=" + r.levels, "BAD", r.badLevels.join(","));
console.log("merged", out.length, "tracks; total levels", out.reduce((s, r) => s + r.levels, 0), "; tracks with issues", out.filter(r => r.bad).length);
