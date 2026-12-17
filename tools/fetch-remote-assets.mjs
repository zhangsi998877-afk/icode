import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, extname } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const MIRROR = join(ROOT, "mirror");
const ORIGIN = "https://c.icode.org.cn";
const BACKEND = "https://c.icode.org.cn";

const remote = JSON.parse(readFileSync(join(ROOT, "remote-assets.json"), "utf8"));

// also crawl css url(...) and js publicPath references
const extra = new Set();
const css = readFileSync(join(MIRROR, "static/css/app.css"), "utf8");
for (const m of css.matchAll(/url\(([^)]+)\)/g)) {
  let u = m[1].trim().replace(/^["']|["']$/g, "");
  if (!u || u.startsWith("data:")) continue;
  extra.add(u);
}
console.log("css url() refs:", extra.size);

const all = new Map();
for (const r of remote) all.set(r, "remote-asset");
for (const e of extra) all.set(e, "css-asset");

let ok = 0, skip = 0, fail = 0;
const manifest = [];
for (const [u, kind] of all) {
  const url = u.startsWith("http") ? u : ORIGIN + (u.startsWith("/") ? u : "/" + u);
  const rel = u.startsWith("http") ? new URL(u).pathname : u.split("?")[0];
  const dest = join(MIRROR, decodeURIComponent(rel).replace(/^\/+/, ""));
  if (existsSync(dest)) { skip++; manifest.push({ url, rel, status: "already" }); continue; }
  try {
    const r = await fetch(url);
    if (!r.ok) { fail++; console.log("FAIL", r.status, u); continue; }
    const buf = Buffer.from(await r.arrayBuffer());
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, buf);
    ok++; manifest.push({ url, rel, bytes: buf.length, status: "downloaded" });
  } catch (e) { fail++; console.log("ERR", u, e.message); }
}
writeFileSync(join(ROOT, "assets-manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`downloaded=${ok} alreadyPresent=${skip} failed=${fail}`);
