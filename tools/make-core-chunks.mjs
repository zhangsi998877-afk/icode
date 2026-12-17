import { copyFileSync, mkdirSync, rmSync, existsSync } from "node:fs";
const src = "D:/kaifa_stu/icode/mirror/static/js";
const dst = "D:/kaifa_stu/icode/evidence/16-core-chunks";
if (existsSync(dst)) rmSync(dst, { recursive: true, force: true });
mkdirSync(dst, { recursive: true });
const files = [
  "app.457a13faebeaa287a27e.js",
  "30.5d86267310e9bfe7ebc4.js",
  "45.132d3159df9eb600b48a.js",
  "3.ec6809cbf1b5f49e719c.js",
];
for (const f of files) { copyFileSync(`${src}/${f}`, `${dst}/${f}`); console.log("copied", f); }
