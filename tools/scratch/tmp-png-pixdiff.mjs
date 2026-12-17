import fs from "node:fs";
import path from "node:path";
import { decodePng } from "./lib/png.mjs";

const OUT = "evidence/98-prod-bytes";
const rep = JSON.parse(fs.readFileSync(OUT + "/fetch-report.json", "utf8"));
function rgba(buf) {
  const d = decodePng(buf);
  const ch = d.channels, out = new Uint8Array(d.width * d.height * 4);
  for (let i = 0, p = 0; i < d.width * d.height; i++, p += 4) {
    if (ch === 4) { out[p] = d.data[i*4]; out[p+1] = d.data[i*4+1]; out[p+2] = d.data[i*4+2]; out[p+3] = d.data[i*4+3]; }
    else if (ch === 3) { out[p] = d.data[i*3]; out[p+1] = d.data[i*3+1]; out[p+2] = d.data[i*3+2]; out[p+3] = 255; }
    else { const v = d.data[i]; out[p]=out[p+1]=out[p+2]=v; out[p+3]=255; }
  }
  return { w: d.width, h: d.height, px: out, ch };
}
for (const r of rep) {
  if (!r.rel.endsWith(".png")) continue;
  const name = r.rel.replace("static/images/", "");
  const lp = fs.readFileSync(path.join("ide-live/mirror/ide", r.rel));
  const pp = fs.readFileSync(path.join(OUT, r.rel.split("/").join("__")));
  let L, P;
  try { L = rgba(lp); P = rgba(pp); } catch (e) { console.log(name, "decode err", e.message); continue; }
  if (L.w !== P.w || L.h !== P.h) {
    // compare by scaling local -> prod? just report alpha coverage stats
    const stat = (X) => { let opaque=0, nonzero=0; for (let i=0;i<X.w*X.h;i++){const a=X.px[i*4+3]; if(a>250)opaque++; if(a>0)nonzero++;} return {opaque, nonzero, total:X.w*X.h}; };
    console.log(name.padEnd(20), "DIM-MISMATCH", L.w+"x"+L.h, "vs", P.w+"x"+P.h, "localAlpha", JSON.stringify(stat(L)), "prodAlpha", JSON.stringify(stat(P)));
    continue;
  }
  let diff = 0, maxd = 0;
  for (let i = 0; i < L.px.length; i += 4) {
    let d = 0;
    for (let c = 0; c < 4; c++) d = Math.max(d, Math.abs(L.px[i+c] - P.px[i+c]));
    if (d > 8) diff++;
    if (d > maxd) maxd = d;
  }
  const total = L.w * L.h;
  console.log(name.padEnd(20), "diffPx", diff, "/", total, "(" + (100*diff/total).toFixed(1) + "%)", "maxDelta", maxd);
}
