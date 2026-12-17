// Enumerate every image path the IDE bundles reference, then test each against the local
// server to see which are REAL images and which silently return index.html (masked 404).
import { readFileSync } from "node:fs";
const files = ["ide-mirror/build.c59ff474.js", "ide-mirror/static__game__ide_main.js",
  "ide-live/mirror/ide/static/game/src/settings.js", "ide-live/mirror/ide/static/game/src/project.js"];
const set = new Set();
for (const f of files) {
  let s; try { s = readFileSync(f, "utf8"); } catch { continue; }
  for (const re of [/\/images\/[A-Za-z0-9_\-./]+\.(png|jpg|jpeg|gif|svg)/g, /\/static\/images\/[A-Za-z0-9_\-./]+\.(png|jpg|jpeg|gif|svg)/g]) {
    for (const m of s.match(re) || []) set.add(m);
  }
}
const list = [...set].sort();
console.log("distinct image paths referenced:", list.length);
let real = 0, fake = 0;
const missing = [];
for (const p of list) {
  const r = await fetch("http://127.0.0.1:8081" + p, { method: "GET" });
  const ct = r.headers.get("content-type") || "";
  if (ct.startsWith("image/")) { real++; }
  else { fake++; missing.push(p + "  [" + ct + "]"); }
}
console.log("real images:", real, " masked-as-html:", fake);
console.log("\n--- missing (first 80) ---");
missing.slice(0, 80).forEach(m => console.log("  " + m));
if (missing.length > 80) console.log("  ... and " + (missing.length - 80) + " more");
