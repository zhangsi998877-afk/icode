import fs from "node:fs";
import path from "node:path";
import { decodePng } from "./lib/png.mjs";

const OUT = "evidence/98-prod-bytes";
const rep = JSON.parse(fs.readFileSync(OUT + "/fetch-report.json", "utf8"));
const rows = [];
for (const r of rep) {
  if (!r.rel.endsWith(".png")) continue;
  const localAbs = path.join("ide-live/mirror/ide", r.rel);
  const prodAbs = path.join(OUT, r.rel.split("/").join("__"));
  const lp = fs.readFileSync(localAbs), pp = fs.readFileSync(prodAbs);
  const dim = (b) => { const d = decodePng(b); return d.width + "x" + d.height; };
  let ldim = "?", pdim = "?";
  try { ldim = dim(lp); } catch (e) { ldim = "ERR " + e.message; }
  try { pdim = dim(pp); } catch (e) { pdim = "ERR " + e.message; }
  rows.push({ rel: r.rel.replace("static/images/", ""), local: ldim, prod: pdim, lb: lp.length, pb: pp.length, same: r.localSha === r.prodSha });
}
for (const r of rows) console.log((r.local === r.prod ? "SAME-SIZE " : "DIFF-DIM  ") + r.rel.padEnd(24) + " local=" + String(r.local).padEnd(12) + " prod=" + String(r.prod).padEnd(12) + " " + r.lb + " -> " + r.pb);

