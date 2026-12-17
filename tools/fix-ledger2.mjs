import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/tools/build-ledger.mjs";
let t = readFileSync(P, "utf8");
t = t.replace(
  "const wf = {\n  evidence_bundle: { artifacts: [], providers: [], environments: [], scenarios: [], captures: [], unknowns: [], records: [] },",
  "const wf = {\n  evidence_bundle: {\n    artifacts: [],\n    providers: [graphEv.provider],\n    environments: [],\n    scenarios: [],\n    captures: [],\n    unknowns: [],\n    records: [{ evidence_id: E, operation: graphEv.operation, predicate_type: graphEv.predicate_type }],\n  },"
);
writeFileSync(P, t);
console.log("patched");
