import fs from "node:fs";
import { load } from "./lib/crop-png.mjs";
import { diffImages } from "./lib/png.mjs";
const A = load("evidence/95-render/26117711-L112-A-normal.png"); // pre-fix
const B = load("evidence/95-render/26117711-L112-on.png");        // post-fix
console.log("A", A.w + "x" + A.h, "B", B.w + "x" + B.h);
const d = diffImages({ width: A.w, height: A.h, data: A.px }, { width: B.w, height: B.h, data: B.px }, 40);
console.log("changed", d.changed, "of", d.total, "bbox", JSON.stringify(d.bbox));
