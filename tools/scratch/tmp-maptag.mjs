import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
const i = s.indexOf('"MapTag"');
console.log("MapTag module at", i);
// find the module block
const m = /cc\._RF\.push\(t,"[^"]+","MapTag"\)/.exec(s);
console.log("push at", m && m.index);
const start = m.index;
const end = s.indexOf("cc._RF.pop()", start);
const mod = s.slice(start, end);
// print the exported defaults object
const dm = /t\.exports\s*=\s*([\s\S]{0,4000})/.exec(mod);
console.log(dm ? dm[1].slice(0, 3500) : mod.slice(0,3500));
