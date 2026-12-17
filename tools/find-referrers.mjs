// Which existing res/import asset references one of the 80 missing map/* tileset SpriteFrames?
import fs from "node:fs";
import path from "node:path";

const miss = JSON.parse(fs.readFileSync("evidence/80-classroom/missing-import.json", "utf8"));
const needles = new Map(); // compressed uuid -> asset path
for (const m of miss) if (m.compressed) needles.set(m.compressed, m.path);
console.log("needles:", needles.size);

const ROOT = "ide-live/mirror/ide/static/game/res";
const referrers = [];
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith(".json")) {
      const s = fs.readFileSync(p, "utf8");
      for (const [c, assetPath] of needles) {
        if (s.includes(c)) referrers.push({ referrer: p.replace(/\\/g, "/"), needs: assetPath });
      }
    }
  }
};
walk(path.join(ROOT, "import"));
walk(path.join(ROOT, "raw-assets"));
console.log("referrer count:", referrers.length);
const byNeed = {};
for (const r of referrers) (byNeed[r.needs] ||= []).push(r.referrer);
for (const [need, refs] of Object.entries(byNeed)) console.log("  ", need, "<-", refs.slice(0, 4).join(", "), refs.length > 4 ? `(+${refs.length - 4})` : "");
fs.writeFileSync("evidence/80-classroom/missing-import-referrers.json", JSON.stringify(byNeed, null, 2));
