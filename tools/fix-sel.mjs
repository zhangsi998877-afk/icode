import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/scenarios/23-ui-login-2026final.json";
let t = readFileSync(P, "utf8");
t = t.replace('"selector": ".btn.prebtn"', '"selector": ".btn.prebtn img"');
writeFileSync(P, t);
console.log("selector updated");
