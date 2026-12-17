import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/tools/build-ledger.mjs";
let t = readFileSync(P, "utf8");
t = t.replace(
  'const nodeStorage = findNode((n) => n.kind === "storage");\nvoid nodeStorage;',
  'const sNodes = graphEv.normalized_result.semantic_graph.nodes;\nconst findSem = (pred) => { const n = sNodes.find(pred); return n ? n.node_id : sNodes[0].node_id; };\nconst semEndpoint = findSem((n) => /endpoint/i.test(n.kind || ""));\nconst semModule = findSem((n) => /module|asset|source/i.test(n.kind || ""));'
);
t = t.replace(
  'const T = (application_node_id, semantic_node_id, location) => ({\n  artifact_sha256: rootSha,\n  application_node_id,\n  semantic_node_id,\n  location,\n});',
  'const T = (application_node_id, semantic_node_id, location) => ({\n  artifact_sha256: rootSha,\n  application_node_id,\n  semantic_node_id,\n  location,\n});'
);
t = t.replace(/T\(nodeAsset, nodeAsset,/g, "T(nodeAsset, semModule,");
t = t.replace(/T\(nodeModule, nodeModule,/g, "T(nodeModule, semModule,");
t = t.replace(/T\(nodeEndpoint, nodeEndpoint,/g, "T(nodeEndpoint, semEndpoint,");
t = t.replace('required_next_evidence: [], disposition: "blocked", review_evidence_ids: [],', 'required_next_evidence: [], disposition: "blocked", review_evidence_ids: [E],');
t = t.replace('required_next_evidence: [], disposition: "out-of-scope", review_evidence_ids: [],', 'required_next_evidence: [], disposition: "out-of-scope", review_evidence_ids: [E],');
writeFileSync(P, t);
console.log("patched builder");
