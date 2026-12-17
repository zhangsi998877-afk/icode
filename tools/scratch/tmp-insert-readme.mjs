import fs from "node:fs";
const section = fs.readFileSync("evidence/101-level-repair/readme-section.md","utf8").replace(/\r\n/g,"\n").trimEnd();
const p = "README.md";
let md = fs.readFileSync(p,"utf8").replace(/\r\n/g,"\n");
const anchor = "## 五之二·附：旧版合成练习页（已非主线，保留兼容）";
if (md.includes("五·十五、关卡画面")) { console.log("already inserted"); process.exit(0); }
const i = md.indexOf(anchor);
if (i < 0) { console.error("anchor not found"); process.exit(1); }
md = md.slice(0,i) + section + "\n\n---\n\n" + md.slice(i);
fs.writeFileSync(p, md);
console.log("inserted", section.length, "chars at offset", i, "-> README now", md.length, "chars");
