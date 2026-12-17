import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/02-js-app-graph.json", "utf8"));
const nodes = j.normalized_result.graph.nodes;
const eps = nodes.filter(n => n.kind === "endpoint");
console.log("endpoint nodes:", eps.length);
console.log(JSON.stringify(eps[0], null, 2).slice(0, 1500));
console.log("---- storage sample ----");
const st = nodes.filter(n => n.kind === "storage");
console.log(JSON.stringify(st[0], null, 2).slice(0, 900));
