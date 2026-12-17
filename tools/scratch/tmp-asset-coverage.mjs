import fs from "node:fs"; import path from "node:path"; import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync("ide-live/mirror/ide/static/game/src/settings.js", "utf8"), ctx);
const S = ctx.window._CCSettings;
const RES = "ide-live/mirror/ide/static/game/res";
let miss = [], ok = 0, raw = 0;
const rawDir = (u) => { const d = path.join(RES, "raw-assets", u.slice(0, 2)); if (!fs.existsSync(d)) return null;
  const f = fs.readdirSync(d).filter((n) => n.startsWith(u)); return f.length ? path.join(d, f[0]) : null; };
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  const u = dash(decodeUuid(tok));
  const p = path.join(RES, "import", u.slice(0, 2), u + ".json");
  if (fs.existsSync(p)) { ok++; continue; }
  const r = rawDir(u);
  if (r) { raw++; continue; }
  miss.push([String(v[0]), v[1], u]);
}
console.log("assets in settings.js:", ok + raw + miss.length, "| import json:", ok, "| raw-assets:", raw, "| TRULY MISSING:", miss.length);
for (const m of miss) console.log("  ", m.join(" "));