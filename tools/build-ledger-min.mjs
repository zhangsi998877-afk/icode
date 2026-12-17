import { readFileSync, writeFileSync } from "node:fs";
const canonical = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/28-canonical-bundle.json", "utf8"));
const rec = canonical.records[0];
const g = rec.normalized_result;
const jag = g.graph.nodes[0].node_id;
const jsrg = g.semantic_graph.nodes[0].node_id;
console.log("jag:", jag.slice(0, 26), "| jsrg:", jsrg.slice(0, 26));
const one = {
  evidence_bundle: canonical,
  manifest: { bindings: [], contradictions: [] },
  reviewed_obligations: [{
    obligation_id: "probe", obligation_version: 1, title: "probe",
    application_layer: "application", family: "probe",
    target: { artifact_sha256: g.root_artifact_sha256, application_node_id: jag, semantic_node_id: jsrg, location: "app/public/static" },
    required: false, required_case_kinds: ["positive"],
    required_original_authority: "static",
    required_fixture_authority: "live-observation",
    required_verifier_authority: "live-observation",
    requires_parser_type: false,
    dependency_obligation_ids: [], residual_unknown_ids: [], unavailable_authority: [],
    required_next_evidence: [], disposition: "out-of-scope", review_evidence_ids: [rec.evidence_id],
  }],
};
writeFileSync("D:/kaifa_stu/icode/evidence/_ledger-min.json", JSON.stringify(one));
