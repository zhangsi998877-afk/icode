import fs from "node:fs";
const r=JSON.parse(fs.readFileSync("evidence/97-mirror-parity/mirror-parity.json","utf8"));
const arr=Array.isArray(r)?r:(r.files||r.results||[]);
console.log("keys:",Object.keys(r).slice(0,8).join(","));
const f404=arr.filter(x=>/404/.test(JSON.stringify(x)));
console.log("404 entries:",f404.length);
for(const x of f404) console.log("  ",JSON.stringify(x).slice(0,220));
