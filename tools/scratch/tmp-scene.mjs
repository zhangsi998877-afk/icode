import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/0e/0e481d199.json","utf8"));
console.log("keys", Object.keys(j));
const s = JSON.stringify(j);
console.log("len", s.length);
for (const m of s.matchAll(/"skeletonData":\{"__uuid__":"([^"]+)"/g)) console.log("skeletonData uuid:", m[1]);
for (const m of s.matchAll(/"_name":"([^"]*[Ss]hip[^"]*)"/g)) console.log("node name:", m[1]);
