import fs from "node:fs";
const p = "D:/kaifa_stu/icode/tools/fetch-authentic-assets.mjs";
let s = fs.readFileSync(p, "utf8");
const before = `      const sj = j && j._skeletonJson;
      good = !!(sj && sj.skeleton && sj.skeleton.hash);
      info = { bones: (sj.bones || []).length, slots: (sj.slots || []).length, anims: Object.keys(sj.animations || {}), hash: sj.skeleton.hash, textures: (j.textures || []).map((x) => x.__uuid__) };`;
const after = `      const sj = j && j._skeletonJson;
      // A fabricated skeleton always carries skeleton.hash === "". Authentic
      // production payloads either have a real hash or no "skeleton" header at
      // all (Cocos particle spines legitimately omit it).
      good = !!(sj && (sj.bones || sj.slots) && (!sj.skeleton || !!sj.skeleton.hash));
      info = { bones: (sj.bones || []).length, slots: (sj.slots || []).length, anims: Object.keys(sj.animations || {}), hash: (sj.skeleton && sj.skeleton.hash) || "(headerless)", textures: (j.textures || []).map((x) => x.__uuid__) };`;
if (!s.includes(before)) { console.error("PATCH ANCHOR NOT FOUND"); process.exit(1); }
s = s.replace(before, after);
fs.writeFileSync(p, s);
console.log("validator relaxed");
