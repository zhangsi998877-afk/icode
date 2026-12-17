import fs from "node:fs"; import path from "node:path";
const OUT = path.join("evidence", "102-dev-grounding");
const all = JSON.parse(fs.readFileSync(path.join(OUT, "grounding-all.json"), "utf8"));
const map = new Map(all.results.map((r) => [r.gameId + ":" + r.level, r]));
const prefer = (a, b) => {
  // a valid measurement always beats a broken one
  const rank = (r) => (r && r.supportGap === 1 ? 3 : r && r.supportGap != null ? 2 : r && r.ok ? 1 : 0);
  return rank(b) > rank(a) ? b : a;
};
for (const d of fs.readdirSync(OUT)) {
  if (!d.startsWith("ground-")) continue;
  const dir = path.join(OUT, d);
  if (!fs.statSync(dir).isDirectory()) continue;
  for (const f of fs.readdirSync(dir)) {
    if (!/^report.*\.json$/.test(f)) continue;
    const rep = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const r of rep.results) {
      const key = rep.gameId + ":" + r.level;
      map.set(key, prefer(map.get(key), { ...r, gameId: rep.gameId }));
    }
  }
}
const results = [...map.values()];
const gaps = results.map((r) => r.supportGap).filter((g) => g != null).sort((a, b) => a - b);
const dist = {}; for (const g of gaps) dist[g] = (dist[g] || 0) + 1;
const summary = {
  generatedAt: new Date().toISOString(),
  tracks: all.tracks, totalLevels: results.length,
  gapDistribution: dist,
  gapMin: gaps[0], gapMedian: gaps[gaps.length >> 1], gapMax: gaps[gaps.length - 1],
  floating: results.filter((r) => r.floating).length,
  unmeasurable: results.filter((r) => r.supportGap == null).length,
  notOk: results.filter((r) => !r.ok).length,
  devPixelsMin: Math.min(...results.map((r) => r.devPixels || 0)),
  devPixelsMedian: results.map((r) => r.devPixels || 0).sort((a, b) => a - b)[results.length >> 1],
  withShip: results.filter((r) => r.supportedByShip).length,
  withGround: results.filter((r) => r.supportedByGround).length,
  bad: results.filter((r) => !r.ok).map((r) => ({ gameId: r.gameId, level: r.level, issues: r.issues })),
};
fs.writeFileSync(path.join(OUT, "grounding-final.json"), JSON.stringify(summary, null, 1));
fs.writeFileSync(path.join(OUT, "grounding-all-final.json"), JSON.stringify({ tracks: all.tracks, results }, null, 1));
console.log(JSON.stringify(summary, null, 1));