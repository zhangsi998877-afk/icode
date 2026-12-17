import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
const start = s.indexOf('cc._RF.push(t,"', 227100);
console.log(JSON.stringify(s.slice(start, start+120)));
const end = s.indexOf("cc._RF.pop()", start);
const mod = s.slice(start, end);
console.log("len", mod.length);
console.log(mod.slice(0, 4000));
