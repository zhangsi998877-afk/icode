import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/app/config.json";
const c = JSON.parse(readFileSync(P, "utf8"));
c.practice = {
  alwaysOpen: true,
  practiceChannel: "learn_2026",
  clockTarget: null,
  clockTargetNote: "null = auto: midpoint of the real captured event window for practiceChannel",
  needPassword: false,
  gamePassword: "8888",
  showSignup: true,
};
writeFileSync(P, JSON.stringify(c, null, 2) + "\n");
console.log(JSON.stringify(c, null, 2));
