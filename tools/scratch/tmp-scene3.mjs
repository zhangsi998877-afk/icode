import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/0e/0e481d199.json","utf8"));
// the scene is under some key; find the key holding an array
let scene = null, key = null;
for (const [k,v] of Object.entries(j)) if (Array.isArray(v) && v.some(o=>o && o.__type__==="cc.Scene")) { scene = v; key = k; break; }
console.log("scene key", key, "len", scene.length);
for (let i=0;i<scene.length;i++) {
  const o = scene[i];
  if (!o || !Array.isArray(o._components)) continue;
  for (const c of o._components) {
    const ci = c.__id__;
    const comp = scene[ci];
    if (comp && comp.__type__ === "sp.Skeleton") {
      console.log("node idx", i, "name", JSON.stringify(o._name), "comp", ci, "skeletonData", JSON.stringify(comp.skeletonData), "defaultSkin", comp.defaultSkin, "animation", comp.animation, "premultipliedAlpha", comp.premultipliedAlpha);
    }
  }
}
