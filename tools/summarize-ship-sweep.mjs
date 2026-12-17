// Aggregates the shard JSONL files of the full ship sweep into one report.
// usage: node tools/summarize-ship-sweep.mjs [dir]
import fs from "node:fs"; import path from "node:path";
const DIR = process.argv[2] || path.join("evidence", "132-ship-full-sweep");
const rows = [];
for (const d of fs.readdirSync(DIR)) {
  const f = path.join(DIR, d, "results.jsonl");
  if (!fs.existsSync(f)) continue;
  for (const line of fs.readFileSync(f, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try { rows.push(JSON.parse(line)); } catch (e) {}
  }
}
const seen = new Map();
for (const r of rows) seen.set(r.gid + ":" + r.level, r);
const all = [...seen.values()];
// The catalogue is the contract for what a student may open: a track that is
// published with 30 levels has its level pointer clamped to 30, so the 31..60
// rows of track 26116611's GameConfig are not openable by design. They are
// reported separately instead of being counted as rendering failures.
const catalog = JSON.parse(fs.readFileSync("app/data/catalog.json", "utf8"));
const maxLevel = new Map();
for (const t of catalog.tracks) maxLevel.set(String(t.gameId), t.levelCount);
const notExposed = all.filter(r => r.level > (maxLevel.get(String(r.gid)) || 999));
const audited = all.filter(r => !notExposed.includes(r));
const ok = audited.filter(r => r.ok);
const bad = audited.filter(r => !r.ok);
const shipPx = audited.map(r => (r.shipAB && r.shipAB.changed) || 0).sort((a, b) => a - b);
const devPx = audited.map(r => (r.devAB && r.devAB.changed) || 0).sort((a, b) => a - b);
const dist = audited.map(r => r.shipDevDist).filter(v => typeof v === "number").sort((a, b) => a - b);
const q = (a, p) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : null;
const byTrack = {};
for (const r of all) {
  if (r.level > (maxLevel.get(String(r.gid)) || 999)) continue;
  const t = byTrack[r.gid] || (byTrack[r.gid] = { gid: r.gid, levels: 0, ok: 0, bad: 0, shipPxMin: 1e9, devPxMin: 1e9 });
  t.levels++; if (r.ok) t.ok++; else t.bad++;
  t.shipPxMin = Math.min(t.shipPxMin, (r.shipAB && r.shipAB.changed) || 0);
  t.devPxMin = Math.min(t.devPxMin, (r.devAB && r.devAB.changed) || 0);
}
const report = {
  generatedAt: new Date().toISOString(),
  levelsAudited: all.length,
  levelsInCatalogue: audited.length,
  levelsNotExposed: notExposed.length,
  notExposedLevels: notExposed.map(r => r.gid + ":" + r.level),
  passed: ok.length,
  failed: bad.length,
  shipPixels: { min: shipPx[0], p10: q(shipPx, 0.1), median: q(shipPx, 0.5), max: shipPx[shipPx.length - 1] },
  devPixels: { min: devPx[0], p10: q(devPx, 0.1), median: q(devPx, 0.5), max: devPx[devPx.length - 1] },
  shipDevDistance: { count: dist.length, min: dist[0], median: q(dist, 0.5), max: dist[dist.length - 1] },
  devOnShipLevels: audited.filter(r => r.devOnShip).length,
  overlaysSeen: audited.filter(r => r.probe && r.probe.overlay).length,
  offsiteRequests: audited.reduce((a, r) => a + ((r.offsite || []).length), 0),
  localAssetErrors: audited.reduce((a, r) => a + ((r.localErrs || []).length), 0),
  byTrack: Object.values(byTrack).sort((a, b) => a.gid.localeCompare(b.gid)),
  failures: bad.map(r => ({ gid: r.gid, level: r.level, issues: r.issues, shipPx: r.shipAB && r.shipAB.changed, devPx: r.devAB && r.devAB.changed, live: r.probe && r.probe.airships.length, declared: r.nShip, levelId: r.probe && r.probe.levelId, error: r.error })),
};
fs.writeFileSync(path.join(DIR, "summary.json"), JSON.stringify(report, null, 1));
console.log("levels", report.levelsAudited, "passed", report.passed, "failed", report.failed);
console.log("ship px", JSON.stringify(report.shipPixels), "dev px", JSON.stringify(report.devPixels));
console.log("ship<->dev distance", JSON.stringify(report.shipDevDistance), "| dev-on-ship levels", report.devOnShipLevels);
console.log("overlays", report.overlaysSeen, "offsite", report.offsiteRequests, "local asset errors", report.localAssetErrors);
if (report.failures.length) console.log(JSON.stringify(report.failures.slice(0, 20), null, 1));
