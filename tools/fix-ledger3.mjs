import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/tools/build-ledger.mjs";
let t = readFileSync(P, "utf8");
t = t.replace(
  "    records: [{ evidence_id: E, operation: graphEv.operation, predicate_type: graphEv.predicate_type }],",
  "    records: [graphEv],"
);
writeFileSync(P, t);
console.log("patched");
