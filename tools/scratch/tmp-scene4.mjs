import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/0e/0e481d199.json","utf8"));
let scene = null;
for (const [k,v] of Object.entries(j)) if (Array.isArray(v) && v.some(o=>o && o.__type__==="cc.Scene")) { scene = v; break; }
for (const i of [7,13,15]) console.log("comp", i, JSON.stringify(scene[i]).slice(0,900), "\n");
console.log("--- node 6/12/14:");
for (const i of [6,12,14]) console.log("node", i, JSON.stringify(scene[i]).slice(0,700), "\n");
