import { readFileSync, writeFileSync } from "node:fs";
const P = "D:/kaifa_stu/icode/tools/verify-source-identity.mjs";
let t = readFileSync(P, "utf8");
t = t.replace(
  'const strip = (s) => s.replace(/^\\s*module\\.exports\\s*=\\s*/, "").replace(/;\\s*$/, "");',
  'const strip = (s) => s.replace(/^\\s*\\/\\/[^\\n]*\\n/g, "").replace(/^\\s*module\\.exports\\s*=\\s*/, "").replace(/;\\s*$/, "").trim();'
);
writeFileSync(P, t);
console.log("patched");
