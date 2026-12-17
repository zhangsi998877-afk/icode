import fs from "node:fs";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";
for (const tok of ["4ax/K18vhP7q1i0hEq1PfU","fe9Cq0RVtGYp9Fj7aekNbN"]) {
  const d = dash(decodeUuid(tok));
  for (const sub of ["import","raw-assets"]) {
    const dir = "ide-live/mirror/ide/static/game/res/" + sub + "/" + d.slice(0,2);
    console.log(tok, d, sub, fs.existsSync(dir) ? fs.readdirSync(dir).filter(f=>f.startsWith(d)).join(",") || "(empty)" : "MISSING");
  }
}
