import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const MIRROR = join(ROOT, "mirror");
const manifest = readFileSync(join(MIRROR, "static/js/manifest.js"), "utf8");

const pairs = {};
for (const m of manifest.matchAll(/(\d+):"([a-f0-9]{16,})"/g)) pairs[m[1]] = m[2];
console.log("chunks:", Object.keys(pairs).length);

const BASE = "https://c.icode.org.cn/static/js/";
const targets = [];
for (const [id, hash] of Object.entries(pairs)) {
  targets.push({ name: `${id}.${hash}.js`, url: `${BASE}${id}.${hash}.js` });
}
for (const n of ["manifest.3fcc15d83806c66d1b38", "app.457a13faebeaa287a27e", "vendor.3e84cf5acb67ef14e1f3"]) {
  targets.push({ name: `${n}.js`, url: `${BASE}${n}.js` });
}

const outDir = join(MIRROR, "static/js");
mkdirSync(outDir, { recursive: true });

let ok = 0, miss = 0;
const results = [];
for (const t of targets) {
  const dest = join(outDir, t.name);
  let r;
  try {
    r = await fetch(t.url);
  } catch (e) {
    console.log("FAIL(net)", t.name, e.message); miss++; continue;
  }
  if (!r.ok) { console.log("FAIL", r.status, t.name); miss++; continue; }
  const buf = Buffer.from(await r.arrayBuffer());
  writeFileSync(dest, buf);
  ok++;
  // source map
  const mapUrl = t.url + ".map";
  try {
    const rm = await fetch(mapUrl);
    if (rm.ok) {
      const mbuf = Buffer.from(await rm.arrayBuffer());
      writeFileSync(dest + ".map", mbuf);
      results.push({ name: t.name, bytes: buf.length, mapBytes: mbuf.length });
      continue;
    }
  } catch { /* no map */ }
  results.push({ name: t.name, bytes: buf.length, mapBytes: 0 });
}
writeFileSync(join(MIRROR, "fetch-results.json"), JSON.stringify(results, null, 2));
console.log(`downloaded=${ok} missing=${miss}`);
const withMap = results.filter(r => r.mapBytes > 0).length;
console.log(`withSourceMap=${withMap}/${results.length}`);
