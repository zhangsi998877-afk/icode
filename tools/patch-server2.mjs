import { readFileSync, writeFileSync } from "node:fs";
const f = "./app/start.js";
let s = readFileSync(f, "utf8");

const before = `  saveRuntime(fresh);
  return fresh;
}
let DB = loadRuntime();`;
const after = `  return fresh;
}
let DB = loadRuntime();
if (!fs.existsSync(RUNTIME_PATH)) saveRuntime();`;

if (!s.includes(before)) throw new Error("anchor not found");
s = s.replace(before, after);
writeFileSync(f, s);
console.log("patched TDZ init order");
