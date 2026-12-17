import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/02-js-app-graph.json", "utf8"));
const nr = j.normalized_result;
writeFileSync("./evidence/02-graph-summary.json", JSON.stringify({
  evidence_id: j.evidence_id, provider: j.provider, confidence: j.confidence,
  analysis_profile: j.analysis_profile,
  summary: nr.summary, statistics: nr.statistics,
  integrity_contradictions: nr.integrity_contradictions,
  limitations: nr.limitations, relationship_coverage: j.relationship_coverage,
}, null, 2));
console.log("=== summary ===");
console.log(JSON.stringify(nr.summary, null, 2).slice(0, 3000));
console.log("=== statistics ===");
console.log(JSON.stringify(nr.statistics, null, 2).slice(0, 2000));
