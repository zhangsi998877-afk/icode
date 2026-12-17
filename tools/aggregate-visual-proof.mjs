// Aggregate the per-track visual proof into one table + two contact sheets
// (one for the spaceship crops, one for the Dev crops).
import fs from "node:fs"; import path from "node:path";
import { decodePng } from "./lib/png.mjs";
import { encodePng } from "./lib/pngw.mjs";

const ROOT = "evidence/122-visual-proof";
const dirs = fs.readdirSync(ROOT).filter(d => fs.statSync(path.join(ROOT, d)).isDirectory());
const rows = [];
const allShip = [], allDev = [];
for (const d of dirs) {
  const f = path.join(ROOT, d, "visual-proof.json");
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const r of j.levels) {
    rows.push(r);
    const tag = `L${String(r.level).padStart(3, "0")}`;
    const sp = path.join(ROOT, d, `${tag}-ship.png`), dv = path.join(ROOT, d, `${tag}-dev.png`);
    if (fs.existsSync(sp)) allShip.push({ src: sp, label: `${d} ${tag}` });
    if (fs.existsSync(dv)) allDev.push({ src: dv, label: `${d} ${tag}` });
  }
}
rows.sort((a, b) => String(a.gameId).localeCompare(String(b.gameId)) || a.level - b.level);
const bad = rows.filter(r => !r.rendered || !r.stable || !r.ship || !r.ship.pixels || !r.ship.bbox);
const devBad = rows.filter(r => !r.dev || !r.dev.pixels || !r.dev.bbox);
const sum = {
  generatedAt: new Date().toISOString(),
  tracks: dirs.length, levels: rows.length,
  shipsMeasured: rows.filter(r => r.ship && r.ship.pixels > 0).length,
  shipsInvisible: bad.length,
  devMeasured: rows.filter(r => r.dev && r.dev.pixels > 0).length,
  devNotMeasured: devBad.length,
  minShipPixels: Math.min(...rows.map(r => (r.ship && r.ship.pixels) || 0)),
  minDevPixels: Math.min(...rows.map(r => (r.dev && r.dev.pixels) || 0)),
  rows,
};
fs.writeFileSync(path.join(ROOT, "visual-proof-summary.json"), JSON.stringify(sum, null, 1));

function sheet(list, name, cols, cellW) {
  if (!list.length) return;
  const first = decodePng(fs.readFileSync(list[0].src));
  const scale = cellW / first.width, cellH = Math.round(first.height * scale);
  const rowsN = Math.ceil(list.length / cols);
  const W = cols * cellW, H = rowsN * cellH;
  const out = Buffer.alloc(W * H * 4, 255);
  list.forEach((it, i) => {
    const img = decodePng(fs.readFileSync(it.src));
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
  fs.writeFileSync(path.join(ROOT, name), encodePng(out, W, H));
  fs.writeFileSync(path.join(ROOT, name.replace(/\.png$/, ".json")), JSON.stringify({ file: name, cols, rows: rowsN, cellW, cellH, order: "row-major", items: list.map((x, i) => ({ cell: i, label: x.label })) }, null, 1));
  console.log("sheet", name, W + "x" + H, list.length, "crops");
}
sheet(allShip, "contact-sheet-ship.png", 10, 170);
sheet(allDev, "contact-sheet-dev.png", 10, 170);
console.log("tracks", sum.tracks, "levels", sum.levels,
  "| ships measured", sum.shipsMeasured, "| ships invisible", sum.shipsInvisible,
  "| dev measured", sum.devMeasured, "| dev not measured", sum.devNotMeasured,
  "| min ship px", sum.minShipPixels, "| min dev px", sum.minDevPixels);
