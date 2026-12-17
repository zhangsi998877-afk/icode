import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/02-js-app-graph.json", "utf8"));
const nodes = j.normalized_result.graph.nodes;
const byKind = {};
for (const n of nodes) byKind[n.kind] = (byKind[n.kind]||0)+1;
console.log("=== kinds ===");
console.log(JSON.stringify(byKind, null, 2));

// find endpoint-ish literals
const re = /^(event|game|user|rank|mobile|sms|foo|israel)\/[A-Za-z]/;
const eps = new Map();
for (const n of nodes) {
  for (const o of (n.observations || [])) {
    const s = JSON.stringify(o);
    for (const m of s.matchAll(/\\"((?:event|game|user|rank|mobile|sms|foo|israel)\/[A-Za-z][A-Za-z0-9_\/\-]*)\\"/g)) {
      if (!eps.has(m[1])) eps.set(m[1], new Set());
      eps.get(m[1]).add(n.kind);
    }
  }
}
console.log("=== endpoint literals seen by REA ===");
for (const [p, kinds] of [...eps.entries()].sort()) console.log("  " + p + "   [" + [...kinds].join(",") + "]");
writeFileSync("./evidence/02-rea-endpoints.json", JSON.stringify([...eps.keys()].sort(), null, 2));
