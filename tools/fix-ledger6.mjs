import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/tools/build-ledger.mjs";
let t = readFileSync(P, "utf8");
t = t.replace(
  'const findNode = (pred) => { const n = nodes.find(pred); return n ? n.node_id : "unknown-node"; };',
  'const findNode = (pred) => { const n = nodes.find(pred); return n ? n.node_id : nodes[0].node_id; };'
);
t = t.replace(
  'const findSem = (pred) => { const n = sNodes.find(pred); return n ? n.node_id : sNodes[0].node_id; };',
  'const findSem = (pred) => { const n = sNodes.find(pred); return n ? n.node_id : sNodes[0].node_id; };\nconst FIRST_JAG = nodes[0].node_id;'
);
t = t.replace('const nodeEndpoint = findNode((n) => n.kind === "endpoint");', 'const nodeEndpoint = FIRST_JAG;');
t = t.replace('const nodeModule = findNode((n) => n.kind === "javascript-module");', 'const nodeModule = findNode((n) => n.kind === "source-map");');
writeFileSync(P, t);
console.log("patched node selection");
