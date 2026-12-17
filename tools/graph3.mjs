import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/02-js-app-graph.json", "utf8"));
const g = j.normalized_result.graph;
const nodes = g.nodes;
const byType = {};
for (const n of nodes) { const t = n.node_type || n.type || "unknown"; byType[t] = (byType[t]||0)+1; }
console.log("=== node types ===");
console.log(JSON.stringify(byType, null, 2));
const edges = g.edges;
const byEdge = {};
for (const e of edges) { const t = e.relation || e.edge_type || e.type || "unknown"; byEdge[t] = (byEdge[t]||0)+1; }
console.log("=== edge types ===");
console.log(JSON.stringify(byEdge, null, 2));
console.log("=== sample node ===");
console.log(JSON.stringify(nodes[0], null, 2).slice(0, 900));
console.log("=== coverage ===");
console.log(JSON.stringify(g.coverage, null, 2).slice(0, 1200));
