import fs from "node:fs";
import { decodeUuid, dash } from "file:///D:/kaifa_stu/icode/tools/lib/spine-lib.mjs";
const ROOT = "D:/kaifa_stu/icode/";
for (const tok of ["e47F9fkLlLd4/Qpl44/IOM","4fIGbVRXNKQIioUAiUQrq1"]) {
  const d = dash(decodeUuid(tok));
  const out = [];
  for (const sub of ["import","raw-assets"]) {
    const dir = ROOT + "ide-live/mirror/ide/static/game/res/" + sub + "/" + d.slice(0,2);
    out.push(sub + "=" + (fs.existsSync(dir) ? (fs.readdirSync(dir).filter(f=>f.startsWith(d)).join(",") || "(empty)") : "MISSING"));
  }
  console.log(tok, d, out.join(" | "));
}
const s = fs.readFileSync(ROOT + "ide-live/mirror/ide/static/game/src/project.js","utf8");
for (const m of [...s.matchAll(/AIRSHIP_ANI\s*:\s*\{[^}]*\}/g)].slice(0,3)) console.log("GLOBAL:", m[0]);
const gi = s.indexOf("AIRSHIP:");
console.log("ctx:", JSON.stringify(s.slice(gi-300, gi+600)));

