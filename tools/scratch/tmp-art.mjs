import fs from "node:fs"; import vm from "node:vm"; import path from "node:path";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js", "utf8"), ctx);
const S = ctx.window._CCSettings;
const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) { const tok=/^[0-9a-zA-Z+/]{22}$/.test(k)?k:S.uuids[+k]; (byPath[v[0]]||=[]).push(tok); }
fs.mkdirSync("evidence/99-ship-focus/art", { recursive: true });
for (const p of ["sp/airship_rd/skeleton.png", "sp/airship_lu/skeleton.png", "sp/hero_rd/skeleton.png", "map/airship1.png", "map/airship2.png"]) {
  const tok = byPath[p] && byPath[p][0];
  if (!tok) { console.log(p, "not declared"); continue; }
  const d = dash(decodeUuid(tok));
  const raw = path.join("ide-live/mirror/ide/static/game/res/raw-assets", d.slice(0,2), d + ".png");
  if (!fs.existsSync(raw)) { console.log(p, "raw png missing", d); continue; }
  const b = fs.readFileSync(raw);
  const out = "evidence/99-ship-focus/art/" + p.replace(/[\\/]/g, "__") + ".png";
  fs.writeFileSync(out, b);
  console.log(p, "->", out, b.length, "bytes", "dims", b.readUInt32BE(16) + "x" + b.readUInt32BE(20));
}
