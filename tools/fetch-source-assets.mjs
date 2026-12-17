import { readFileSync, writeFileSync, readdirSync, statSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "recovered/src");
const MIRROR = join(ROOT, "mirror");

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(vue|js|json)$/.test(e)) out.push(p);
  }
  return out;
}

const urls = new Set();
const RE = /https:\/\/c\.icode\.org\.cn\/[A-Za-z0-9_\-./%${}]+/g;
const RE2 = /`https:\/\/c\.icode\.org\.cn\/[^`]*\$\{[^}]*\}[^`]*/g;
for (const f of walk(SRC)) {
  const t = readFileSync(f, "utf8");
  for (const m of t.matchAll(RE)) urls.add(m[0].replace(/["',)]+$/, ""));
}
console.log("absolute urls found:", urls.size);
for (const u of [...urls].sort()) console.log("  " + u);

// download static-looking ones
const STATIC_EXT = /\.(png|jpg|jpeg|gif|svg|ico|woff2?|ttf|eot|mp3|mp4|css|js)$/i;
const results = [];
for (const u of urls) {
  if (!STATIC_EXT.test(u)) continue;
  const rel = new URL(u).pathname;
  const dest = join(MIRROR, decodeURIComponent(rel).replace(/^\/+/, ""));
  if (existsSync(dest)) { results.push({ url: u, status: "present" }); continue; }
  try {
    const r = await fetch(u);
    if (!r.ok) { results.push({ url: u, status: "http-" + r.status }); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
    results.push({ url: u, status: "downloaded", bytes: buf.length });
  } catch (e) { results.push({ url: u, status: "err", error: e.message }); }
}
writeFileSync(join(ROOT, "source-url-assets.json"), JSON.stringify(results, null, 2));
console.log("asset fetch:", JSON.stringify(results.reduce((a, r) => (a[r.status] = (a[r.status] || 0) + 1, a), {})));
