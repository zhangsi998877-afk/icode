import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
const dir="evidence/98-prod-bytes";
const files=fs.readdirSync(dir).filter(f=>f!=="fetch-report.json"&&f!=="index.html");
const rel=(f)=>f.replace(/^static__/,"static/").replace(/__/g,"/");
let same=0, diff=0, missing=0; const diffs=[];
for(const f of files){
  const r=rel(f);
  const disk=path.join("ide-live","mirror","ide",r);
  if(!fs.existsSync(disk)){missing++;diffs.push("MISSING "+r);continue;}
  const a=crypto.createHash("sha256").update(fs.readFileSync(path.join(dir,f))).digest("hex");
  const b=crypto.createHash("sha256").update(fs.readFileSync(disk)).digest("hex");
  if(a===b) same++; else {diff++; diffs.push("DIFF "+r);}
}
console.log("prod-bytes files="+files.length+" identical="+same+" diff="+diff+" missing="+missing);
console.log(diffs.slice(0,20).join("\n"));
