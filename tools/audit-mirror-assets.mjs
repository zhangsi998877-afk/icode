// Audit: every asset declared in settings.js must exist in the local mirror.
import fs from "node:fs";
import vm from "node:vm";
import { decodeUuid, dash } from "file:///D:/kaifa_stu/icode/tools/lib/spine-lib.mjs";
const ROOT = "D:/kaifa_stu/icode/";
const RES = ROOT + "ide-live/mirror/ide/static/game/res/";
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(ROOT + "ide-live/mirror/ide/static/game/src/settings.js","utf8"), ctx);
const S = ctx.window._CCSettings;
fs.writeFileSync(ROOT + "tools/tmp-settings.json", JSON.stringify(S));
const EXT = { 2: "png", 3: "mp3", 4: "wav", 5: "ogg", 6: "mp4", 7: "plist", 9: "json", 8: "ttf", 10: "fnt", 11: "json" };
const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push({ key: k, type: v[1], tok });
}
const missing = [], fabricated = [];
let total = 0;
for (const [p, list] of Object.entries(byPath)) {
  for (const b of list) {
    total++;
    const d = dash(decodeUuid(b.tok));
    const imp = RES + "import/" + d.slice(0,2) + "/" + d + ".json";
    const raw = RES + "raw-assets/" + d.slice(0,2) + "/" + d + "." + (EXT[b.type] || "bin");
    const hasImp = fs.existsSync(imp), hasRaw = fs.existsSync(raw);
    if (!hasImp && !hasRaw) { missing.push({ path: p, tok: b.tok, type: b.type, uuid: d }); continue; }
    // fabricated spine detection
    if (hasImp && /skeleton\.json$/.test(p)) {
      try {
        const j = JSON.parse(fs.readFileSync(imp, "utf8"));
        const sj = j && j._skeletonJson;
        if (sj && sj.skeleton && !sj.skeleton.hash) fabricated.push({ path: p, tok: b.tok, uuid: d, imp: imp.replace(ROOT,""), bones: (sj.bones||[]).length, slots: (sj.slots||[]).length, anims: Object.keys(sj.animations||{}).length });
      } catch (e) { missing.push({ path: p, tok: b.tok, type: b.type, uuid: d, note: "unparsable" }); }
    }
  }
}
console.log("total raw asset entries:", total);
console.log("MISSING (no import & no raw):", missing.length);
for (const m of missing) console.log("   ", m.path, m.type, m.uuid, m.note||"");
console.log("FABRICATED spine (empty hash):", fabricated.length);
for (const f of fabricated) console.log("   ", f.path, f.uuid, "bones",f.bones,"slots",f.slots,"anims",f.anims);
fs.writeFileSync(ROOT + "tools/lib/missing-assets.json", JSON.stringify({ missing, fabricated }, null, 1));
