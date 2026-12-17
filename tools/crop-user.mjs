import { decodePng } from "./lib/png.mjs";
import { encodePng, crop, scale } from "./lib/pngw.mjs";
import fs from "node:fs";
const f = "D:/cache/tmp/codex-clipboard-d6b596de-460e-4b33-8486-01a5e243f63f.png";
const img = decodePng(fs.readFileSync(f));
fs.mkdirSync("evidence/126-user-shot", { recursive: true });
const boxes = { a: { x: 450, y: 480, w: 180, h: 160 }, b: { x: 430, y: 440, w: 240, h: 200 } };
for (const [k, box] of Object.entries(boxes)) {
  const c = crop(img.data, img.width, img.height, box);
  const s = scale(c.data, c.width, c.height, 4);
  fs.writeFileSync("evidence/126-user-shot/dev-" + k + ".png", encodePng(s.data, s.width, s.height));
  let blue = 0, cyan = 0;
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
    const i = (y * img.width + x) * 4;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    if (b > 110 && b > r + 25 && g > r) blue++;
    if (b > 150 && g > 170 && r < 160) cyan++;
  }
  console.log(k, JSON.stringify(box), "blueish=" + blue, "cyan=" + cyan);
}
