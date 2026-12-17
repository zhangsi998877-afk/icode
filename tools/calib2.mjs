import { decodePng } from "./lib/png.mjs";
import fs from "node:fs";
for (const f of ["evidence/122-visual-proof/diag-26116611-L7.png","evidence/119-prod-vs-local/PROD-26116611-L7.png"]) {
  if (!fs.existsSync(f)) { console.log("MISSING", f); continue; }
  const img = decodePng(fs.readFileSync(f));
  let tan = 0, dark = 0;
  const cnt = new Map();
  for (let i = 0; i < img.width * img.height; i++) { const j = i * 4;
    const r = img.data[j], g = img.data[j+1], b = img.data[j+2];
    if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) tan++;
    if (r < 40 && g < 45 && b < 70) dark++;
    const k = (r>>3)+","+(g>>3)+","+(b>>3); cnt.set(k,(cnt.get(k)||0)+1);
  }
  let top=0; for (const v of cnt.values()) if (v>top) top=v;
  console.log(f, "tan="+tan, "dark="+dark, "cov="+(1-top/(img.width*img.height)).toFixed(4), img.width+"x"+img.height);
}
