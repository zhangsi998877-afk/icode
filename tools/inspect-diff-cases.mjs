import { readFileSync } from "node:fs";
const DIR = "D:/kaifa_stu/icode/mirror/static/js";
const m = JSON.parse(readFileSync(`${DIR}/0.53ee6ce3c3d7844eba46.js.map`, "utf8"));
const i = m.sources.indexOf("webpack:///src/assets/images/logo.png");
const c = m.sourcesContent[i];
console.log("PNG map content first 120 chars:");
console.log(JSON.stringify(c.slice(0, 120)));
console.log("len:", c.length);
console.log("");
const a = JSON.parse(readFileSync(`${DIR}/app.457a13faebeaa287a27e.js.map`, "utf8"));
const j = a.sources.indexOf("webpack:///src/utils/i18n/zh.json");
const jc = a.sourcesContent[j];
console.log("zh.json map content first 200 chars:");
console.log(JSON.stringify(jc.slice(0, 200)));
const local = readFileSync("D:/kaifa_stu/icode/recovered/src/utils/i18n/zh.json", "utf8");
console.log("zh.json local first 200 chars:");
console.log(JSON.stringify(local.slice(0, 200)));
console.log("");
const s = JSON.parse(readFileSync(`${DIR}/48.e135f235b87ade48f256.js.map`, "utf8"));
s.sources.forEach((src, idx) => {
  if (src.includes("israel2026/signup.vue")) {
    console.log("signup variant:", src, "len", s.sourcesContent[idx].length);
    console.log("   first 160:", JSON.stringify(s.sourcesContent[idx].slice(0, 160)));
  }
});
