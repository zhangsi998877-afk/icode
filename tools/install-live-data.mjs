import { mkdirSync, copyFileSync, readdirSync, writeFileSync, readFileSync } from "node:fs";
const SRC = "D:/kaifa_stu/icode/evidence/21-live-payloads";
const DST = "D:/kaifa_stu/icode/app/data/live";
mkdirSync(DST, { recursive: true });
const events = {}, games = {};
for (const f of readdirSync(SRC)) {
  const j = JSON.parse(readFileSync(`${SRC}/${f}`, "utf8"));
  if (f.startsWith("event__")) {
    if (j.code === 0 && j.data && j.data.channel) events[j.data.channel] = j.data;
  } else if (f.startsWith("gameinfo__")) {
    if (j.code === 0 && j.data) games[String(j.data.gameId)] = j.data;
  }
}
writeFileSync(`${DST}/channels.json`, JSON.stringify(events, null, 1));
writeFileSync(`${DST}/games.json`, JSON.stringify(games, null, 1));
const schools = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/20-real-schools.json", "utf8"));
writeFileSync(`${DST}/schools.json`, JSON.stringify(schools.data, null, 1));
console.log("channels:", Object.keys(events).length, Object.keys(events).join(", "));
console.log("games:", Object.keys(games).length);
console.log("schools:", schools.data.length);
