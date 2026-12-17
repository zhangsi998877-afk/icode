import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/app/config.json";
const c = JSON.parse(readFileSync(P, "utf8"));
c.practice.autoEnroll = true;
writeFileSync(P, JSON.stringify(c, null, 2) + "\n");
console.log("autoEnroll:", c.practice.autoEnroll);
