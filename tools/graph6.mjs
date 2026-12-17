import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/02-js-app-graph.json", "utf8"));
const nodes = j.normalized_result.graph.nodes;

const routes = [], http = [], storage = [];
for (const n of nodes) {
  if (n.kind === "endpoint") {
    const ns = n.identity?.namespace;
    const key = n.identity?.key;
    let value = key;
    try { value = JSON.parse(key.replace(/^\["literal",/, '["').replace(/\]$/, ']')); } catch {}
    const val = Array.isArray(value) ? value[1] : key;
    const rec = { value: val, mechanisms: [...new Set((n.observations||[]).map(o=>o.properties?.mechanism))] };
    if (ns === "route") routes.push(rec); else http.push({ namespace: ns, ...rec });
  }
  if (n.kind === "storage") {
    storage.push({ namespace: n.identity?.namespace, name: n.identity?.key,
      mechanisms: [...new Set((n.observations||[]).map(o=>o.properties?.mechanism))] });
  }
}
const uniq = (arr, keyFn) => { const m = new Map(); for (const r of arr) m.set(keyFn(r), r); return [...m.values()]; };

const R = uniq(routes, r=>r.value).sort((a,b)=>String(a.value).localeCompare(String(b.value)));
const H = uniq(http, r=>r.namespace+"|"+r.value).sort((a,b)=>String(a.value).localeCompare(String(b.value)));
const S = uniq(storage, r=>r.namespace+"|"+r.name).sort((a,b)=>String(a.name).localeCompare(String(b.name)));

console.log("=== ROUTES (" + R.length + ") ===");
for (const r of R) console.log("  " + r.value);
console.log("=== HTTP ENDPOINTS (" + H.length + ") by namespace ===");
const nsCount = {}; for (const h of H) nsCount[h.namespace]=(nsCount[h.namespace]||0)+1;
console.log(JSON.stringify(nsCount));
for (const h of H) console.log("  [" + h.namespace + "] " + h.value);
console.log("=== STORAGE (" + S.length + ") ===");
const sCount={}; for(const s of S) sCount[s.namespace]=(sCount[s.namespace]||0)+1;
console.log(JSON.stringify(sCount));
for (const s of S) console.log("  [" + s.namespace + "] " + s.name);

writeFileSync("./evidence/02-rea-inventory.json", JSON.stringify({ routes: R, http_endpoints: H, storage: S }, null, 2));
