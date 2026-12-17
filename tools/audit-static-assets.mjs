// Static audit: every /static/... path the mirrored bundles reference must exist on disk.
// Runtime 404s only surface one level at a time; this walks the whole bundle instead.
import fs from "node:fs";
import path from "node:path";

const ROOT = "ide-live/mirror/ide";
const seen = new Map(); // url -> [referencing files]

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(js|css|json|html)$/.test(e.name)) out.push(p);
  }
  return out;
};

const RE = /["'(](\/static\/[A-Za-z0-9_\-./%]+?\.(?:png|jpg|jpeg|gif|svg|webp|mp3|wav|ogg|json|atlas|ttf|woff2?))["')]/g;
// webpack url(...) forms
const RE2 = /url\((?:"|')?(\/static\/[^)"']+?)(?:"|')?\)/g;

for (const f of walk(ROOT)) {
  let s;
  try { s = fs.readFileSync(f, "utf8"); } catch { continue; }
  for (const re of [RE, RE2]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(s))) {
      const url = m[1];
      if (!seen.has(url)) seen.set(url, []);
      if (seen.get(url).length < 3) seen.get(url).push(path.basename(f));
    }
  }
}

const missing = [];
for (const [url, refs] of seen) {
  const local = path.join(ROOT, decodeURIComponent(url.replace(/^\/static\//, "static/")));
  if (!fs.existsSync(local)) missing.push({ url, refs });
}

missing.sort((a, b) => a.url.localeCompare(b.url));
console.log(`referenced: ${seen.size}   missing: ${missing.length}\n`);
const groups = {};
for (const m of missing) {
  const dir = path.dirname(m.url);
  (groups[dir] ||= []).push(m);
}
for (const [dir, rows] of Object.entries(groups)) {
  console.log(`--- ${dir}  (${rows.length})`);
  rows.slice(0, 40).forEach((r) => console.log("   " + r.url + "   <- " + r.refs.join(",")));
  if (rows.length > 40) console.log(`   ... +${rows.length - 40} more`);
  console.log();
}
fs.writeFileSync("evidence/80-classroom/missing-assets.json", JSON.stringify(missing, null, 2));
