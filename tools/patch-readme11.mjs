// Splice narrative block (items 5..11) into README "交互缺陷修复".
import fs from "node:fs";
const block = fs.readFileSync("tools/lib/readme-block.md", "utf8").trimEnd();
const readme = fs.readFileSync("README.md", "utf8");
if (readme.includes("**11.")) { console.log("item 11 already present; nothing to do."); process.exit(0); }
const startMarker = "**5. 关卡里少了一艘飞船";
const endAnchor = "> localStorage 会失效，但**服务端草稿仍在**，重新登录同账号即可恢复。";
const s = readme.indexOf(startMarker);
const e = readme.indexOf(endAnchor);
if (s < 0 || e < 0) { console.error("markers missing", { s, e }); process.exit(1); }
const eEnd = e + endAnchor.length;
const out = readme.slice(0, s) + block + "\n\n" + readme.slice(eEnd);
fs.writeFileSync("README.md", out, "utf8");
console.log("README spliced; item 11 added. length", readme.length, "->", out.length);
