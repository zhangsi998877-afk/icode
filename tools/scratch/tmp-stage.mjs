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
const tmx = Object.keys(byPath).filter(p => p.endsWith(".tmx"));
console.log("tmx paths:", tmx.length, "sample:", tmx.slice(0, 3), "...", tmx.slice(-3));
for (const name of ["map/stage_2224.tmx", "map/stage_1.tmx", "map/stage_112.tmx"]) {
  const tok = byPath[name] && byPath[name][0];
  console.log(name, "declared:", !!tok);
  if (tok) {
    const d = dash(decodeUuid(tok));
    const imp = "ide-live/mirror/ide/static/game/res/import/" + d.slice(0, 2) + "/" + d + ".json";
    const raw = "ide-live/mirror/ide/static/game/res/raw-assets/" + d.slice(0, 2) + "/" + d + ".tmx";
    console.log("   ", d, "import:", fs.existsSync(imp), "raw:", fs.existsSync(raw));
  }
}
const c = await fetch("http://127.0.0.1:8080/game/queryGameLevelSetting", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=26117711&level=112" });
console.log("queryGameLevelSetting:", (await c.text()).slice(0, 400));
