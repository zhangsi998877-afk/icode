import { readFileSync, writeFileSync } from "node:fs";
const rd = (f) => JSON.parse(readFileSync(`D:/kaifa_stu/icode/evidence/${f}.json`, "utf8")).normalized_result;
const wf = {
  before_scenario: rd("10-original-login"),
  after_scenario: rd("11-local-login"),
};
writeFileSync("D:/kaifa_stu/icode/evidence/12-compare-input.json", JSON.stringify(wf));
console.log("input bytes:", JSON.stringify(wf).length);
