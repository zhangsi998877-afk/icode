import { readFileSync } from "node:fs";
const c = JSON.parse(readFileSync("D:/kaifa_stu/icode/api-contract.json", "utf8"));
const t = readFileSync("D:/kaifa_stu/icode/app/start.js", "utf8");
const miss = [];
for (const e of c) {
  const p = e.path.split("?")[0];
  if (!t.includes('"' + p + '"')) miss.push(p);
}
console.log("endpoints in contract:", c.length);
console.log("NOT implemented:", miss.length);
for (const m of miss) console.log("   -", m);
