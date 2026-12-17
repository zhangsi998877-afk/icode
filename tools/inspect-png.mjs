import { readFileSync } from "node:fs";
const DIR = "D:/kaifa_stu/icode/mirror/static/js";
const m = JSON.parse(readFileSync(`${DIR}/0.53ee6ce3c3d7844eba46.js.map`, "utf8"));
console.log("sources containing logo.png:");
m.sources.forEach((src, idx) => {
  if (src.includes("logo.png")) {
    const c = (m.sourcesContent || [])[idx];
    console.log("  ", src, "| content:", c == null ? "null" : "len " + c.length, c ? JSON.stringify(c.slice(0, 100)) : "");
  }
});
