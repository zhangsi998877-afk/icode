// Crop / zoom a PNG region (tools/lib/png.mjs already returns normalised RGBA).
import fs from "node:fs";
import zlib from "node:zlib";
import { decodePng } from "./png.mjs";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = c ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}
export function encodePng(w, h, rgba) {
  const raw = Buffer.alloc(h * (w * 4 + 1));
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0)),
  ]);
}
export function load(file) {
  const d = decodePng(fs.readFileSync(file));
  return { w: d.width, h: d.height, px: d.data };
}
export function crop(img, X, Y, W, H, S = 1) {
  const ow = W * S, oh = H * S;
  const out = Buffer.alloc(ow * oh * 4, 0);
  for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) {
    const sx = Math.min(img.w - 1, Math.max(0, X + Math.floor(i / S)));
    const sy = Math.min(img.h - 1, Math.max(0, Y + Math.floor(j / S)));
    img.px.copy(out, (j * ow + i) * 4, (sy * img.w + sx) * 4, (sy * img.w + sx) * 4 + 4);
  }
  return { w: ow, h: oh, px: out };
}
if (process.argv[1] && process.argv[1].endsWith("crop-png.mjs")) {
  const [src, dst, x, y, w, h, scale] = process.argv.slice(2);
  const img = load(src);
  const c = crop(img, Number(x), Number(y), Number(w), Number(h), Number(scale || 1));
  fs.writeFileSync(dst, encodePng(c.w, c.h, c.px));
  console.log("cropped", src, "->", dst, c.w + "x" + c.h, "src", img.w + "x" + img.h);
}
