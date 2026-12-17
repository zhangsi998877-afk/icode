import fs from "node:fs";
import { load } from "./lib/crop-png.mjs";
import { diffImages } from "./lib/png.mjs";
const a = load(process.argv[2]), b = load(process.argv[3]);
const d = diffImages({ width: a.w, height: a.h, data: a.px }, { width: b.w, height: b.h, data: b.px }, 30);
console.log("changed", d.changed, "of", d.total, "bbox", JSON.stringify(d.bbox));
