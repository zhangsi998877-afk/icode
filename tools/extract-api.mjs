import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "recovered/src");

function walk(dir, out = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(vue|js)$/.test(e)) out.push(p);
  }
  return out;
}

const files = walk(SRC);
const api = new Map(); // path -> {method, files:[]}

for (const f of files) {
  const text = readFileSync(f, "utf8");
  const rel = f.slice(SRC.length + 1).replace(/\\/g, "/");
  // $http.getAxios( "path"  |  .get("path") | .post("path")  possibly multiline
  const re = /\$http\s*\.\s*getAxios\s*(\.\s*(get|post|put|delete|patch)\s*\()?\s*[\(]?\s*([`"'])([^`"']+)\3/g;
  let m;
  while ((m = re.exec(text))) {
    const method = (m[2] || "get").toUpperCase();
    let p = m[4].trim();
    if (p.startsWith("/")) p = p.slice(1);
    if (!api.has(p)) api.set(p, { methods: new Set(), files: new Set() });
    api.get(p).methods.add(method);
    api.get(p).files.add(rel);
  }
  // also catch getAxios.post("path") style used oddly
  const re2 = /getAxios\s*\.\s*(get|post|put|delete|patch)\s*\(\s*([`"'])([^`"']+)\2/g;
  while ((m = re2.exec(text))) {
    let p = m[3].trim().replace(/^\//, "");
    if (!api.has(p)) api.set(p, { methods: new Set(), files: new Set() });
    api.get(p).methods.add(m[1].toUpperCase());
    api.get(p).files.add(rel);
  }
}

const rows = [...api.entries()].map(([path, v]) => ({
  path, methods: [...v.methods].sort(), files: [...v.files].sort(),
})).sort((a, b) => a.path.localeCompare(b.path));

writeFileSync(join(ROOT, "api-contract.json"), JSON.stringify(rows, null, 2));
console.log("API endpoints:", rows.length);
for (const r of rows) console.log(`  ${r.methods.join("|").padEnd(12)} ${r.path}`);
