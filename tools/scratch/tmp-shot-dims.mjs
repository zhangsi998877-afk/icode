import { decodePng } from "./lib/png.mjs";
import fs from "node:fs";
const p="D:/cache/tmp/codex-clipboard-d6b596de-460e-4b33-8486-01a5e243f63f.png";
const b=fs.readFileSync(p);
const img=decodePng(b);
console.log("dims", img.width, img.height, "channels", img.data.length/(img.width*img.height));
