// Re-score the cold batch with the theme-agnostic criteria and write the report.
import fs from "node:fs";
const P = "evidence/130-cold-batch/summary.json";
const s = JSON.parse(fs.readFileSync(P, "utf8"));
for (const r of s.results) {
  r.ok = !!(r.probe && !r.probe.overlay
    && r.probe.levelId === r.level
    && r.shipAB && r.shipAB.changed > 80
    && r.devAB && r.devAB.changed > 50
    && Array.isArray(r.offsite) && r.offsite.length === 0
    && !r.error);
}
fs.writeFileSync(P, JSON.stringify(s, null, 1));
const ok = s.results.filter(r => r.ok);
const bad = s.results.filter(r => !r.ok);
console.log("total", s.results.length, "PASS", ok.length, "FAIL", bad.length);
for (const r of bad) console.log("  BAD", r.gameId + ":" + r.level, JSON.stringify({ err: r.error, probe: r.probe, ship: r.shipAB, dev: r.devAB, off: r.offsite }).slice(0, 300));
const tan = ok.map(r => r.census.tan).sort((a, b) => a - b);
const ship = ok.map(r => r.shipAB.changed).sort((a, b) => a - b);
const dev = ok.map(r => r.devAB.changed).sort((a, b) => a - b);
const off = ok.reduce((a, r) => a + r.offsite.length, 0);
const ov = ok.filter(r => r.probe.overlay).length;
const lvl = ok.filter(r => r.probe.levelId === r.level).length;
console.log("overlaySeen", ov, "| levelIdMatches", lvl + "/" + ok.length, "| offsiteRequests", off);
console.log("tan   min/med/max", tan[0], tan[tan.length >> 1], tan[tan.length - 1]);
console.log("ship  min/med/max", ship[0], ship[ship.length >> 1], ship[ship.length - 1]);
console.log("dev   min/med/max", dev[0], dev[dev.length >> 1], dev[dev.length - 1]);
const byTrack = new Map();
for (const r of ok) byTrack.set(r.gameId, (byTrack.get(r.gameId) || 0) + 1);
console.log("tracks covered", byTrack.size, "| levels per track", [...new Set(byTrack.values())].join("/"));