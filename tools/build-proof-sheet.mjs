// Tile the ship / dev crops of a visual-proof run into one sheet so a whole
// sample can be eyeballed at a glance.
import fs from "node:fs"; import path from "node:path";
import { decodePng } from "./lib/png.mjs";
import { encodePng } from "./lib/pngw.mjs";

const dir = process.argv[2];
const kind = process.argv[3] || "ship";
const cols = Number(process.argv[4] || 6);
const cellW = Number(process.argv[5] || 200);
const files = fs.readdirSync(dir).filter(f => f.endsWith(`-${kind}.png`))
  .sort((a, b) => Number(/L(\d+)/.exec(a)[1]) - Number(/L(\d+)/.exec(b)[1]));
if (!files.length) { console.error("no", kind, "crops in", dir); process.exit(1); }
const first = decodePng(fs.readFileSync(path.join(dir, files[0])));
const scale = cellW / first.width;
const cellH = Math.round(first.height * scale);
const rows = Math.ceil(files.length / cols);
const W = cols * cellW, H = rows * cellH;
const out = Buffer.alloc(W * H * 4, 255);
files.forEach((f, i) => {
  const img = decodePng(fs.readFileSync(path.join(dir, f)));
  const ox = (i % cols) * cellW, oy = Math.floor(i / cols) * cellH;
  for (let y = 0; y < cellH; y++) {
    const sy = Math.min(img.height - 1, Math.floor(y / scale));
    for (let x = 0; x < cellW; x++) {
      const sx = Math.min(img.width - 1, Math.floor(x / scale));
      const s = (sy * img.width + sx) * 4, d = ((oy + y) * W + ox + x) * 4;
      out[d] = img.data[s]; out[d + 1] = img.data[s + 1]; out[d + 2] = img.data[s + 2]; out[d + 3] = 255;
    }
  }
});
const dst = path.join(dir, `contact-sheet-${kind}.png`);
fs.writeFileSync(dst, encodePng(out, W, H));
fs.writeFileSync(path.join(dir, `contact-sheet-${kind}.json`), JSON.stringify({ file: path.basename(dst), cols, rows, cellW, cellH, sources: files }, null, 1));
console.log("sheet:", dst, W + "x" + H, files.length, "crops");
