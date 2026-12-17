import { decodePng } from "./lib/png.mjs";
import fs from "node:fs";
const files = [
  "evidence/100-standing-audit/sweep-26116611/L001-030-L007.png",
  "evidence/122-visual-proof/26116611/diag-26116611-L7.png",
  "evidence/125-ship-where/26117711-L112/cold.png",
  "evidence/125-ship-where/26117711-L112/warm.png",
  "evidence/124-ship-coldload/26117711-L112/A1-t59.png",
  "evidence/122-visual-proof/26117711/L112-full.png",
];
function stats(img) {
  const cnt = new Map(); let tan = 0, tan2 = 0, dark = 0;
  for (let i = 0; i < img.width * img.height; i++) { const j = i * 4;
    const r = img.data[j], g = img.data[j + 1], b = img.data[j + 2];
    const k = (r >> 3) + "," + (g >> 3) + "," + (b >> 3); cnt.set(k, (cnt.get(k) || 0) + 1);
    if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) tan++;
    if (r > 215 && g > 180 && b > 110 && b < 200) tan2++;
    if (r < 40 && g < 45 && b < 70) dark++;
  }
  let top = 0; for (const v of cnt.values()) if (v > top) top = v;
  return { coverage: +(1 - top / (img.width * img.height)).toFixed(4), tan, tan2, dark, size: img.width + "x" + img.height };
}
for (const f of files) {
  if (!fs.existsSync(f)) { console.log("MISSING", f); continue; }
  console.log(f.replace(/^.*\//, ""), JSON.stringify(stats(decodePng(fs.readFileSync(f)))));
}
