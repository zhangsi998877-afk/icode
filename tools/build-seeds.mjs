import { readFileSync, writeFileSync } from "node:fs";
const application = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/16-core-graph.json", "utf8"));
const jobs = [
  ["route-login", { kind: "route", value: "/:channel/login" }],
  ["route-userindex", { kind: "route", value: "/:channel/userIndex" }],
  ["str-gameid", { kind: "string", value: "GameId_", match: "exact" }],
  ["str-userlogin", { kind: "string", value: "user/channel/userLogin", match: "exact" }],
  ["str-leaderboard", { kind: "string", value: "rank/queryUserLeaderboard", match: "exact" }],
  ["str-sessionexpired", { kind: "string", value: "Session_Expired_Message", match: "exact" }],
];
for (const [id, seed] of jobs) {
  writeFileSync("D:/kaifa_stu/icode/evidence/seed-" + id + ".json", JSON.stringify({ application, seed }));
}
console.log("seeds written:", jobs.length);
