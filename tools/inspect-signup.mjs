import { readFileSync } from "node:fs";
const m = JSON.parse(readFileSync("D:/kaifa_stu/icode/mirror/static/js/48.e135f235b87ade48f256.js.map", "utf8"));
m.sources.forEach((s, i) => {
  if (!s.includes("israel2026/signup.vue")) return;
  const c = m.sourcesContent[i] || "";
  console.log("---", s, "len", c.length);
  console.log("first 200:", JSON.stringify(c.slice(0, 200)));
  console.log("has <template>:", /<template>/.test(c), "| module-id marker in first 400:", /\/\/ module id =|component-normalizer/.test(c.slice(0, 400)));
});
