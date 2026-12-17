import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/tools/build-ledger.mjs";
let t = readFileSync(P, "utf8");
t = t.replace(
  /const wf = \{\n  evidence_bundle: \{[\s\S]*?\n  \},\n  manifest:/,
  'const canonical = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/28-canonical-bundle.json", "utf8"));\nconst wf = {\n  evidence_bundle: canonical,\n  manifest:'
);
writeFileSync(P, t);
console.log("patched to use canonical bundle");
