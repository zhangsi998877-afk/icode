import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/02-js-app-graph.json", "utf8"));
const g = j.normalized_result.graph;
console.log("graph keys:", Object.keys(g).join(", "));
for (const [k, v] of Object.entries(g)) {
  const n = Array.isArray(v) ? v.length : (v && typeof v === "object" ? Object.keys(v).length : typeof v);
  console.log("  " + k + " => " + n);
}
const sg = j.normalized_result.semantic_graph;
console.log("semantic_graph keys:", Object.keys(sg || {}).join(", "));
