import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
const i = s.indexOf('cc._RF.push(t,"48985rHUVBKwbNSLhuscY5U","MapComponent")');
const j = s.indexOf('cc._RF.pop()', i);
console.log("MapComponent len", j-i);
console.log(s.slice(i, j+20));
