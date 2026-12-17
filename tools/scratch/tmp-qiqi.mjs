import fs from "node:fs";
const c = fs.readFileSync("tools/lib/modules/QiQi.js","utf8");
function show(name, len=2200){ const i=c.indexOf(name); console.log("\n===== "+name+" =====\n"+(i<0?"NOT FOUND":c.slice(i,i+len).replace(/\{key:/g,"\n{key:"))); }
show("initData:", 1500);
show("_updatePos", 1200);
