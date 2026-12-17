import fs from "node:fs";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
for (const [name, tok] of [["map2.png","4aqNzMNSFOx4G+iz9KjpoA"],["frame3.png","3eDmn3uepBn5TA+9pYi2XR"]]) {
  const d = dash(decodeUuid(tok));
  const out = [];
  for (const sub of ["import","raw-assets"]) {
    const dir = "ide-live/mirror/ide/static/game/res/" + sub + "/" + d.slice(0,2);
    out.push(sub + ": " + (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f=>f.startsWith(d)).join(",") || "(dir empty)" : "MISSING DIR"));
  }
  console.log(name, tok, "->", d, out.join(" | "));
}
