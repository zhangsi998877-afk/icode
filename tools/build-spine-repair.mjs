// Rebuilds the sp.SkeletonData import entries that are absent from the captured
// mirror. Each asset's atlas + texture DID ship; only the skeleton description was
// never mirrored, so cc.loader.loadRes() never called back and every spine-backed
// game entity (spaceship, energy crystal, santa, ...) rendered as an empty node.
//
// Two sources are used, in order of fidelity:
//   1. an authentic SkeletonData that survived elsewhere in res/import and whose
//      atlas text matches byte-for-byte  -> copied verbatim, only textures rebound
//   2. otherwise                            -> rebuilt from the shipped atlas: regions
//      whose names form a numeric run become the animation frames, the largest
//      remaining region becomes the body, everything else stacks as detail parts.
import fs from "fs";
import path from "path";
import { parseAtlas, synthesizeSkeleton, firstPageText } from "./lib/spine-lib.mjs";

const RES = "ide-live/mirror/ide/static/game/res";
const ANIM_NAMES = ["animation", "daiji", "dianji", "stay", "walk", "boom", "fashu", "huanhu", "jump"];
const missing = JSON.parse(fs.readFileSync("tools/lib/missing-spine.json", "utf8"));

const norm = (s) => (s || "").replace(/\s+/g, "");

// --- collect authentic SkeletonData bodies already present --------------------
const generated = new Set(missing.map((m) => path.resolve(m.target)));
const authentic = [];
(function collect() {
  const imp = path.join(RES, "import");
  for (const d1 of fs.readdirSync(imp)) {
    const p1 = path.join(imp, d1);
    if (!fs.statSync(p1).isDirectory()) continue;
    for (const f of fs.readdirSync(p1)) {
      const fp = path.join(p1, f);
      if (generated.has(path.resolve(fp))) continue; // never donate to ourselves
      const txt = fs.readFileSync(fp, "utf8");
      if (!txt.includes('"sp.SkeletonData"')) continue;
      try {
        const j = JSON.parse(txt);
        if (j && j.__type__ === "sp.SkeletonData") authentic.push(j);
      } catch {}
    }
  }
})();
console.log("authentic SkeletonData bodies found in mirror:", authentic.length);

let reused = 0, rebuilt = 0;
const report = [];
for (const m of missing) {
  const atlasText = fs.readFileSync(m.atlasFile, "utf8");
  // sp.SkeletonData._getTexture() matches the atlas page name against textureNames,
  // so the names must be the atlas page names, not the on-disk uuid filenames.
  const firstPage = firstPageText(atlasText);
  const textureNames = parseAtlas(firstPage).map((pg) => pg.name);

  const donor = authentic.find((a) => norm(a._atlasText) === norm(atlasText));
  let asset, mode;
  if (donor) {
    asset = JSON.parse(JSON.stringify(donor));
    mode = "reused-authentic";
    reused++;
  } else {
    asset = {
      __type__: "sp.SkeletonData",
      _name: "skeleton",
      _native: "raw-skeleton.json",
      _skeletonJson: synthesizeSkeleton(parseAtlas(firstPage), ANIM_NAMES),
      _atlasText: firstPage,
    };
    mode = "rebuilt-from-atlas";
    rebuilt++;
  }
  asset._name = asset._name || "skeleton";
  asset.textures = [{ __uuid__: m.textureTok }];
  asset.textureNames = textureNames;

  fs.mkdirSync(path.dirname(m.target), { recursive: true });
  fs.writeFileSync(m.target, JSON.stringify(asset));
  const pages = parseAtlas(asset._atlasText)[0];
  const anims = Object.keys(asset._skeletonJson.animations || {});
  report.push({ path: m.path, mode, slots: (asset._skeletonJson.slots || []).length, anims: anims.join(","), regions: pages ? pages.regions.length : 0, target: m.targetRel });
  console.log(
    (mode === "reused-authentic" ? "  reuse " : "  build ") +
    m.path.padEnd(32) + " regions=" + String(pages ? pages.regions.length : 0).padStart(3) +
    " slots=" + String((asset._skeletonJson.slots || []).length).padStart(3) +
    " anims=[" + anims.join(",") + "]");
}
console.log("\nreused authentic: " + reused + "   rebuilt from atlas: " + rebuilt + "   total: " + missing.length);
fs.writeFileSync("tools/lib/spine-repair-report.json", JSON.stringify(report, null, 1));

