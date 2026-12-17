// Tile every level thumbnail of a sweep into one contact sheet so a whole track can
// be eyeballed at a glance. Decodes one image at a time (a full track is ~250 MB raw).
import fs from "node:fs"; import path from "node:path";
import { decodePng } from "./lib/png.mjs";
import { encodePng } from "./lib/crop-png.mjs";

const dir = process.argv[2];
const cols = Number(process.argv[3] || 10);
const cellW = Number(process.argv[4] || 168);
const prefix = process.argv[5] ?? "all-";
const re = new RegExp("^" + prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "L(\\d+)\\.png$");
const files = fs.readdirSync(dir).filter(f => re.test(f))
  .sort((a,b)=>Number(/L(\d+)/.exec(a)[1])-Number(/L(\d+)/.exec(b)[1]));
if (!files.length) { console.error("no", prefix, "thumbs in", dir); process.exit(1); }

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
      out[d] = img.data[s]; out[d+1] = img.data[s+1]; out[d+2] = img.data[s+2]; out[d+3] = 255;
    }
  }
});
const dst = path.join(dir, "contact-sheet.png");
fs.writeFileSync(dst, encodePng(W, H, out));
fs.writeFileSync(path.join(dir, "contact-sheet-index.json"), JSON.stringify({
  file: path.basename(dst), cols, rows, cellW, cellH,
  order: "row-major, left-to-right, top-to-bottom",
  levels: files.map((f,i) => ({ cell: i, level: Number(/L(\d+)/.exec(f)[1]) })),
}, null, 1));
console.log("contact sheet:", dst, W + "x" + H, files.length, "levels");
