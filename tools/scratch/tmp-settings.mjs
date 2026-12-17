import fs from "node:fs";
import vm from "node:vm";
const src = fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js","utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const S = ctx.window._CCSettings;
fs.writeFileSync("tools/tmp-settings.json", JSON.stringify(S));
console.log("uuids:", S.uuids.length, "assets:", Object.keys(S.rawAssets.assets).length);
const byPath = {};
for (const [k,v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push({ key:k, type:v[1], tok });
}
for (const name of ["map/mapAtlas.plist","map/frame3.png","map/map2.png","map/airship1.png","map/airship2.png"]) {
  console.log(name, "->", JSON.stringify(byPath[name] || "NOT FOUND"));
}
console.log("--- all map/*.png with frame/atlas in name:");
for (const p of Object.keys(byPath)) if (/^map\/.*(frame|atlas|airship|ship)/i.test(p)) console.log("  ", p, JSON.stringify(byPath[p].map(b=>b.tok)));
