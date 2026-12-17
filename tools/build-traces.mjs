import { readFileSync, writeFileSync } from "node:fs";
const application = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/16-core-graph.json", "utf8"));
const seeds = [
  { id: "login-endpoint", seed: { kind: "literal", value: "user/channel/userLogin" } },
  { id: "gameid-storage", seed: { kind: "literal", value: "GameId_" } },
  { id: "score-endpoint", seed: { kind: "literal", value: "game/queryUserGameScore" } },
  { id: "expired-code", seed: { kind: "literal", value: "Session_Expired_Message" } },
];
for (const s of seeds) {
  const wf = { application, seed: s.seed };
  const out = `D:/kaifa_stu/icode/evidence/17-trace-${s.id}.json`;
  writeFileSync(out, JSON.stringify(wf));
  console.log("wrote", out, fs_size(out));
}
function fs_size(p) { return readFileSync(p).length; }
