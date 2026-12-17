import { readFileSync, writeFileSync } from "node:fs";
const application = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/16-core-graph.json", "utf8"));
const variants = {
  "api-slash": { kind: "api", entry_path: ["/rank/queryUserLeaderboard"] },
  "api-seg": { kind: "api", entry_path: ["rank", "queryUserLeaderboard"] },
  "route": { kind: "route", value: "/:channel/login" },
  "string": { kind: "string", value: "GameId_", match: "exact" },
};
for (const k of Object.keys(variants)) {
  const p = "D:/kaifa_stu/icode/evidence/probe-" + k + ".json";
  writeFileSync(p, JSON.stringify({ application, seed: variants[k] }));
  console.log("wrote", p);
}
