import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8");
for (const name of ["map2.png","frame3.png","airship1.png","airship2.png"]) {
  const re = new RegExp("[\\\\\\"']" + name.replace(".","\\.") + "[\\\\\\"']\\s*:\\s*\\[\\s*\\\"([^\\\"]+)\\\"\\s*,\\s*(\\d+)", "g");
  const hits = [...s.matchAll(re)];
  console.log(name, "->", hits.map(h=>h[1]+" type="+h[2]).join(", ") || "NOT FOUND");
}
