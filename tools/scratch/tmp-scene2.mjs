import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/0e/0e481d199.json","utf8"));
const s = JSON.stringify(j);
for (const pat of [/"sp\.Skeleton"/g, /"AirShip[^"]*"/g, /"Skeleton"/g, /"__uuid__":"[A-Za-z0-9+/]{22}"/g]) {
  const hits = [...s.matchAll(pat)].map(m=>m[0]);
  console.log(pat, "count", hits.length, hits.length? [...new Set(hits)].slice(0,10).join(" ") : "");
}
// find the object containing 'Skeleton'
for (const [k,v] of Object.entries(j)) {
  const vs = JSON.stringify(v);
  if (/Skeleton/.test(vs)) console.log("KEY", k, "len", vs.length, "sample:", vs.slice(0, 600));
}
