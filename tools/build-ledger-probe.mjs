import { readFileSync, writeFileSync } from "node:fs";
const wf = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/27-obligation-input.json", "utf8"));
wf.evidence_bundle.unknowns = [{ unknown_id: "backend-logic-not-shipped" }];
writeFileSync("D:/kaifa_stu/icode/evidence/_ledger-p3.json", JSON.stringify(wf));
