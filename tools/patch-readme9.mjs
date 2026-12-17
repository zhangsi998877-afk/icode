// Splice narrative block items into README "交互缺陷修复" and refresh the tools table.
import fs from "node:fs";
const block = fs.readFileSync("tools/lib/readme-block.md", "utf8").trimEnd();
const anchor = "三条通道全部钉成 `zh`；`local-ui.css` 同时隐藏 `div.headLanguage` 与它的下拉菜单。";
const readme = fs.readFileSync("README.md", "utf8");
if (readme.includes("**9.")) { console.log("item 9 already present; nothing to do."); process.exit(0); }
if (!readme.includes(anchor)) { console.error("README anchor missing"); process.exit(1); }
// replace the whole readme-block region (starts at "**5. 关卡里少了一艘飞船") up to the anchor end
const startMarker = "**5. 关卡里少了一艘飞船";
const s = readme.indexOf(startMarker);
const aEnd = readme.indexOf(anchor) + anchor.length;
if (s < 0) { console.error("start marker missing"); process.exit(1); }
const out = readme.slice(0, s) + block + readme.slice(aEnd);
fs.writeFileSync("README.md", out, "utf8");
console.log("README spliced; item 9 added. length", readme.length, "->", out.length);
