// One table for the whole catalogue: every track, how many levels declare a
// ship, how many of those actually painted pixels, and where the Dev stands.
// Reads the per-track sweep reports plus the static audit and fails loudly on
// any level that promises a ship and paints nothing.
import fs from "node:fs";
import path from "node:path";

const audit = JSON.parse(fs.readFileSync("evidence/100-standing-audit/level-support-audit.json", "utf8"));
const rows = [];
let missingReports = [];

for (const t of audit.tracks) {
  const g = String(t.gameId);
  const file = path.join("evidence/100-standing-audit", `sweep-${g}`, "report-all.json");
  if (!fs.existsSync(file)) { missingReports.push(g); continue; }
  const r = JSON.parse(fs.readFileSync(file, "utf8"));
  const res = r.results || [];
  const shipLevels = res.filter((x) => (x.expectShip || 0) > 0);
  const ghosts = shipLevels.filter((x) => (x.shipPixels || 0) <= 0);
  // the sweep records the painted-area fraction as terrainCoverage; a level that
  // renders almost nothing is a failed render, not a successful empty level.
  const blank = res.filter((x) => (x.terrainCoverage !== undefined) && x.terrainCoverage < 0.02);
  const problems = res.filter((x) => (x.issues || []).length);
  rows.push({
    gameId: g, name: t.name, levels: res.length,
    declaredShipLevels: t.shipLevels ?? shipLevels.length,
    sweptShipLevels: shipLevels.length,
    shipsVisible: shipLevels.length - ghosts.length,
    ghosts: ghosts.map((x) => x.level),
    nearBlank: blank.map((x) => x.level),
    issues: problems.flatMap((x) => (x.issues || []).map((i) => `L${x.level}:${i}`)),
  });
}

rows.sort((a, b) => a.gameId.localeCompare(b.gameId));
const tot = rows.reduce((a, r) => ({
  levels: a.levels + r.levels,
  declared: a.declared + r.declaredShipLevels,
  swept: a.swept + r.sweptShipLevels,
  visible: a.visible + r.shipsVisible,
  ghosts: a.ghosts + r.ghosts.length,
}), { levels: 0, declared: 0, swept: 0, visible: 0, ghosts: 0 });

const report = { generatedAt: new Date().toISOString(), tracks: rows.length, totals: tot, missingReports, rows };
fs.mkdirSync("evidence/116-sweep-summary", { recursive: true });
fs.writeFileSync("evidence/116-sweep-summary/sweep-summary.json", JSON.stringify(report, null, 1));

console.log("gameId    name              levels  shipLvls  visible  ghosts  nearBlank  issues");
for (const r of rows) {
  console.log(
    r.gameId.padEnd(9),
    String(r.name || "").padEnd(17),
    String(r.levels).padStart(5),
    String(r.sweptShipLevels).padStart(9),
    String(r.shipsVisible).padStart(7),
    String(r.ghosts.length).padStart(6),
    String(r.nearBlank.length).padStart(9),
    String(r.issues.length).padStart(6),
    r.ghosts.length ? " <== GHOSTS " + r.ghosts.join(",") : "",
  );
}
console.log("");
console.log("tracks reported:", rows.length, "of", audit.tracks.length);
console.log("levels swept:", tot.levels, "| declared ship levels:", tot.declared, "| ship levels swept:", tot.swept);
console.log("ships visible:", tot.visible, "| ships invisible:", tot.ghosts);
if (missingReports.length) console.log("no report yet for:", missingReports.join(" "));
console.log(tot.ghosts === 0 && rows.every((r) => r.issues.length === 0) ? "SWEEP SUMMARY: PASS" : "SWEEP SUMMARY: FAIL");
