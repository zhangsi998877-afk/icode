import fs from "node:fs"; import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js", "utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) { const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
for (const p of ["sp/airship_rd/skeleton.json", "sp/hero_rd/skeleton.json"]) {
  const d = dash(decodeUuid(byPath[p][0]));
  const imp = "ide-live/mirror/ide/static/game/res/import/" + d.slice(0, 2) + "/" + d + ".json";
  const raw = fs.readFileSync(imp, "utf8");
  const j = JSON.parse(raw);
  console.log("===", p, "keys:", Object.keys(j).join(","));
  console.log(raw.slice(0, 1200));
  console.log("...");
}
