// Aggregate the latest per-level cold-start spot re-checks into one report.
// Each source file is written by tools/audit-level-visual.mjs (tag = spot).
import fs from "node:fs"; import path from "node:path";
const ROOT = path.join("evidence", "129-cold-audit");
const shipLevels = new Set(JSON.parse(fs.readFileSync(path.join("tools", "lib", "ship-levels.json"), "utf8")).map(l => l.gid + ":" + l.level));
const rows = [];
for (const dir of fs.readdirSync(ROOT)) {
  const f = path.join(ROOT, dir, "spot-verdict.json");
  if (!fs.existsSync(f)) continue;
  const v = JSON.parse(fs.readFileSync(f, "utf8"));
  rows.push({ gid: v.gameId, level: v.level, expectsShip: shipLevels.has(v.gameId + ":" + v.level),
    overlay: v.overlayPresent, levelDrawn: v.levelDrawn, airshipNodes: v.airshipNodes,
    shipDrawn: v.shipDrawn, shipPx: v.shipChangedPx, devDrawn: v.devDrawn, devPx: v.devChangedPx,
    offsite: v.offsiteRequests, png: path.join("evidence", "129-cold-audit", dir, "spot-full.png").replace(/\\/g, "/") });
}
rows.sort((a, b) => (a.gid + a.level).localeCompare(b.gid + b.level));
const bad = rows.filter(r => r.overlay || !r.devDrawn || r.offsite > 0 || (r.expectsShip && !r.shipDrawn));
const out = { generatedAt: new Date().toISOString(), source: "tools/audit-level-visual.mjs <gid> <level> spot",
  levels: rows.length, failed: bad.length,
  shipLevelsChecked: rows.filter(r => r.expectsShip).length,
  shipPixelMin: Math.min(...rows.filter(r => r.expectsShip).map(r => r.shipPx)),
  rows };
fs.mkdirSync("evidence/136-spot-recheck", { recursive: true });
fs.writeFileSync(path.join("evidence", "136-spot-recheck", "spot-recheck.json"), JSON.stringify(out, null, 2));
console.log("levels", out.levels, "failed", out.failed, "shipLevels", out.shipLevelsChecked, "shipPxMin", out.shipPixelMin);
if (bad.length) console.log(bad);
