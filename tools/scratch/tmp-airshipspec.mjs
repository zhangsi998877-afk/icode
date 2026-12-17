import fs from "node:fs"; import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js", "utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push(tok);
}
for (const p of Object.keys(byPath).filter(x => /airship/.test(x))) {
  const tok = byPath[p][0];
  const d = dash(decodeUuid(tok));
  const imp = "ide-live/mirror/ide/static/game/res/import/" + d.slice(0, 2) + "/" + d + ".json";
  if (!fs.existsSync(imp)) { console.log(p.padEnd(38), "MISSING", d); continue; }
  const j = JSON.parse(fs.readFileSync(imp, "utf8"));
  const c = j.content || j;
  const sk = c.skeleton || {};
  console.log(p.padEnd(38), j.__type__, String(fs.statSync(imp).size).padStart(8),
    "hash=" + JSON.stringify(sk.hash), "bones=" + ((c.bones||[]).length), "slots=" + ((c.slots||[]).length),
    "anims=" + Object.keys(c.animations||{}).length);
  if ((c.bones||[]).length) console.log("      bones:", c.bones.map(b=>b.name).join(","));
  if ((c.slots||[]).length) console.log("      slots:", c.slots.map(s=>s.name).join(","));
}
