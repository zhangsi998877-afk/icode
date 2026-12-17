import { decodePng } from "./lib/png.mjs";
import { encodePng, crop, scale } from "./lib/pngw.mjs";
import fs from "node:fs";
const files = {
  "cold124": "evidence/124-ship-coldload/26117711-L112/A1-t59.png",
  "cold125": "evidence/125-ship-where/26117711-L112/cold.png",
  "warm125": "evidence/125-ship-where/26117711-L112/warm.png",
  "proof112": "evidence/122-visual-proof/26117711/L112-full.png",
};
for (const [k, f] of Object.entries(files)) {
  if (!fs.existsSync(f)) { console.log(k, "MISSING", f); continue; }
  const img = decodePng(fs.readFileSync(f));
  const box = { x: 290, y: 330, w: 90, h: 80 };
  const c = crop(img.data, img.width, img.height, box);
  const s = scale(c.data, c.width, c.height, 5);
  fs.writeFileSync("evidence/125-ship-where/crop-" + k + ".png", encodePng(s.data, s.width, s.height));
  // count "hovercraft blue" pixels in the region: blue-ish (b > r+20 and b>90)
  let blue = 0, cyan = 0;
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
    const i = (y * img.width + x) * 4;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    if (b > 110 && b > r + 25 && g > r) blue++;
    if (b > 150 && g > 170 && r < 160) cyan++;
  }
  console.log(k, "size", img.width + "x" + img.height, "blueish=" + blue, "cyan=" + cyan);
}
