import fs from "node:fs";
const l=JSON.parse(fs.readFileSync("evidence/101-level-repair/repair-ledger.json","utf8"));
for(const r of l.repairs) console.log(r.stage, "track", r.track, "L"+r.level, "->", r.status, r.cellsFilled?("("+r.cellsFilled+" cells)"):"");
