import { readFileSync, writeFileSync } from "node:fs";
for (const f of ["10-original-login", "11-local-login"]) {
  const nr = JSON.parse(readFileSync(`D:/kaifa_stu/icode/evidence/${f}.json`, "utf8")).normalized_result;
  writeFileSync(`D:/kaifa_stu/icode/evidence/${f}.nr.json`, JSON.stringify(nr));
  console.log(f, "->", JSON.stringify(nr).length, "bytes");
}
