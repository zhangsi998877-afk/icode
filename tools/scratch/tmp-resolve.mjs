import fs from "node:fs";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const S = JSON.parse(fs.readFileSync("tools/tmp-settings.json","utf8"));
const byPath = {};
for (const [k,v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push({ key:k, type:v[1], tok });
}
function fileFor(tok) {
  const d = dash(decodeUuid(tok));
  for (const sub of ["import","raw-assets"]) {
    const dir = "ide-live/mirror/ide/static/game/res/" + sub + "/" + d.slice(0,2);
    if (!fs.existsSync(dir)) continue;
    const hit = fs.readdirSync(dir).filter(f=>f.startsWith(d));
    if (hit.length) return { sub, file: hit.map(f=>sub+"/"+d.slice(0,2)+"/"+f) };
  }
  return null;
}
for (const name of ["map/map2.png","map/frame3.png","map/airship1.png","map/airship2.png","map/mapAtlas.png","map/mapAtlas.plist","map/frame113.png","map/frame.png","map/frame1.png","map/frame4.png"]) {
  for (const b of byPath[name] || []) {
    const f = fileFor(b.tok);
    console.log(name.padEnd(20), b.tok, "->", f ? f.file.join(",") : "*** MISSING ***");
  }
}

