import { readFileSync, writeFileSync } from "node:fs";
const p = "D:/kaifa_stu/icode/app/start.js";
let s = readFileSync(p, "utf8");
const b = s;
s = s.replace(
  `'location.replace("/practice.html?highLevel=1&mode="+encodeURIComponent(q.get("mode"))+'`,
  `'location.replace("/ide/?highLevel=1&mode="+encodeURIComponent(q.get("mode"))+'`
);
// refresh the stale comments that still describe the synthetic practice page
s = s.replace("//   (a) a literal \"//ide.icode.org.cn?...\" in some chunks (rewritten to /practice.html by",
              "//   (a) a literal \"//ide.icode.org.cn?...\" in some chunks (rewritten to /ide/ by");
s = s.replace("// (mode+game+channel) is sent to /practice.html (preserving the params practice.html reads), and a",
              "// (mode+game+channel) is sent to the mirrored IDE at /ide/ (preserving the params the IDE reads), and a");
s = s.replace("// the click lands on \"/?&mode=..&game=..&channel=..&language=zh\" - local,\n//       but the SPA home rather than the practice page.",
              "// the click lands on \"/?&mode=..&game=..&channel=..&language=zh\" - local, but the SPA\n//       home rather than the IDE, which is why the bootstrap script redirects it to /ide/.");
s = s.replace("// the query (channel/game/mode) is preserved so practice.html selects the right track.",
              "// the query (channel/game/mode) is preserved so the IDE selects the right track.");
if (s === b) throw new Error("no change");
writeFileSync(p, s);
console.log("ok");
