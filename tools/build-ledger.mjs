import { readFileSync, writeFileSync } from "node:fs";
import crypto from "node:crypto";

const R = "D:/kaifa_stu/icode/";
const sha = (p) => crypto.createHash("sha256").update(readFileSync(R + p)).digest("hex");

// canonical evidence bundle exported by REA (do not hand-merge; must stay canonical)
const bundle = JSON.parse(readFileSync(R + "evidence/28-canonical-bundle.json", "utf8"));
const graphEv = bundle.records[0];
const rootSha = graphEv.normalized_result.root_artifact_sha256;
const GRAPH_EID = graphEv.evidence_id;
const nodes = graphEv.normalized_result.graph.nodes;
const FIRST_JAG = nodes[0].node_id;
const findNode = (pred) => { const n = nodes.find(pred); return n ? n.node_id : FIRST_JAG; };
const nodeModule = findNode((n) => n.kind === "source-map");
const semModule = graphEv.normalized_result.semantic_graph.nodes[0].node_id;

const T = (application_node_id, semantic_node_id, location) => ({ artifact_sha256: rootSha, application_node_id, semantic_node_id, location });
const CASE = ["positive", "negative"];

const OWNS = {
  "frontend-bundle-byte-fidelity": { module_path: "mirror/static/js/app.js", symbol: "shipped-bundle", owner_sha256: sha("mirror/static/js/app.js") },
  "source-map-source-recovery": { module_path: "recovered/src/service/HttpService.js", symbol: "HttpService", owner_sha256: sha("recovered/src/service/HttpService.js") },
  "api-contract-surface": { module_path: "app/start.js", symbol: "routeDispatch", owner_sha256: sha("app/start.js") },
  "event-and-gameinfo-payload-fidelity": { module_path: "app/data/live/games.json", symbol: "queryGameInfo", owner_sha256: sha("app/data/live/games.json") },
  "event-window-practice-clock": { module_path: "app/start.js", symbol: "getTime", owner_sha256: sha("app/start.js") },
  "multi-channel-tenancy": { module_path: "app/data/live/channels.json", symbol: "getEvent", owner_sha256: sha("app/data/live/channels.json") },
  "scss-original-text": { module_path: "app/public/static/css/app.54003dc8162d6377d9ce6ea1715a8871.css", symbol: "contest-style", owner_sha256: sha("app/public/static/css/app.54003dc8162d6377d9ce6ea1715a8871.css") },
  "backend-logic-not-shipped": { module_path: "https://service.icode.org.cn", symbol: "JavaSpringBackend", owner_sha256: rootSha },
  "ide-judge-subsystem": { module_path: "https://ide.icode.org.cn", symbol: "JudgeSubsystem", owner_sha256: rootSha },
};

const DEF = [
  { id: "frontend-bundle-byte-fidelity", title: "Serve the shipped production JavaScript/CSS bundle unmodified", layer: "application", family: "static-artifact", loc: "mirror/static", node: FIRST_JAG, auth: "static" },
  { id: "source-map-source-recovery", title: "Recover original SFC/JS source from published source maps", layer: "application", family: "source-recovery", loc: "recovered/src", node: nodeModule, auth: "static", deps: ["frontend-bundle-byte-fidelity"] },
  { id: "api-contract-surface", title: "Reproduce all 28 backend endpoints the client calls", layer: "protocol", family: "http-api", loc: "app/start.js", node: FIRST_JAG, auth: "runtime", deps: ["source-map-source-recovery"], unavailable: ["process"] },
  { id: "event-and-gameinfo-payload-fidelity", title: "Return production-identical event and gameInfo payloads", layer: "protocol", family: "http-api", loc: "app/data/live", node: FIRST_JAG, auth: "runtime", deps: ["api-contract-surface"] },
  { id: "event-window-practice-clock", title: "Keep practice reachable without falsifying API payloads", layer: "runtime", family: "time", loc: "foo/getTime", node: FIRST_JAG, auth: "runtime", deps: ["event-and-gameinfo-payload-fidelity"] },
  { id: "multi-channel-tenancy", title: "Serve all captured real channels with their own UI variants", layer: "application", family: "multi-tenancy", loc: "app/data/live/channels.json", node: FIRST_JAG, auth: "runtime", deps: ["event-and-gameinfo-payload-fidelity"] },
  { id: "backend-logic-not-shipped", title: "Original Java/Spring backend implementation", layer: "other", family: "http-api", loc: "https://service.icode.org.cn", node: FIRST_JAG, auth: "static", required: false, disposition: "blocked", unavailable: ["static"] },
  { id: "ide-judge-subsystem", title: "ide.icode.org.cn blockly/python/cpp judge", layer: "other", family: "ide", loc: "https://ide.icode.org.cn", node: FIRST_JAG, auth: "static", required: false, disposition: "out-of-scope", unavailable: ["static"] },
  { id: "scss-original-text", title: "Original SCSS sources for contest styling", layer: "application", family: "style", loc: "src/style/contest.scss", node: nodeModule, auth: "static", required: false, disposition: "blocked", deps: ["source-map-source-recovery"], unavailable: ["static"] },
];

const obligations = DEF.map((o) => ({
  obligation_id: o.id, obligation_version: 1, title: o.title,
  application_layer: o.layer, family: o.family, target: T(o.node, semModule, o.loc),
  required: o.required !== false, required_case_kinds: CASE,
  required_original_authority: o.auth,
  required_fixture_authority: o.auth === "runtime" ? "live-observation" : "unit",
  required_verifier_authority: o.auth === "runtime" ? "live-observation" : "unit",
  requires_parser_type: false,
  dependency_obligation_ids: o.deps || [], residual_unknown_ids: [], unavailable_authority: o.unavailable || [],
  required_next_evidence: [], disposition: o.disposition || "active", review_evidence_ids: [GRAPH_EID],
}));

// Manifest: real owners bound. Fixtures/verifier intentionally unbound — REA requires
// rea.reconstruction-proof (observed, verify_reconstruction_obligations) evidence which
// this environment cannot mint; leaving them empty keeps the ledger honest.
const bindings = DEF.filter((o) => (o.disposition || "active") === "active").map((o) => ({
  obligation_id: o.id, owner: OWNS[o.id], parser_type: null, original_cases: [], fixtures: [], verifier: null,
}));

const wf = { evidence_bundle: bundle, manifest: { bindings, contradictions: [] }, reviewed_obligations: obligations };
writeFileSync(R + "evidence/27-obligation-input.json", JSON.stringify(wf));
console.log("obligations:", obligations.length, "| bindings:", bindings.length, "| graph:", GRAPH_EID.slice(0, 16));
