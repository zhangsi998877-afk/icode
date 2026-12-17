import fs from "node:fs";
const r=JSON.parse(fs.readFileSync("evidence/100-standing-audit/level-support-audit.json","utf8"));
console.log(JSON.stringify(r.floating,null,1));
