import { readFileSync, writeFileSync } from "node:fs";
const p = "D:/kaifa_stu/icode/README.md";
let t = readFileSync(p, "utf8");
t = t.replace("\u57fa\u7840\u75c5\u6001\u5b9a\u4f4d\u5668", "\u57fa\u7840\u8868\u5355\u5b9a\u4f4d\u5668");
writeFileSync(p, t);
console.log("fixed");
