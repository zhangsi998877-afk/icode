import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "recovered/src");
function walk(d, o = []) { for (const e of readdirSync(d)) { const p = join(d, e); statSync(p).isDirectory() ? walk(p, o) : /\.(vue|js)$/.test(e) && o.push(p); } return o; }
const pkgs = new Map();
for (const f of walk(SRC)) {
  const t = readFileSync(f, "utf8");
  const re = /(?:from\s+|require\(\s*|import\s+)["']([^"'.][^"']*)["']/g;
  let m;
  while ((m = re.exec(t))) {
    const spec = m[1];
    if (spec.startsWith("@/") || spec.startsWith("./") || spec.startsWith("../")) continue;
    let name;
    if (spec.startsWith("@")) name = spec.split("/").slice(0, 2).join("/");
    else name = spec.split("/")[0];
    pkgs.set(name, (pkgs.get(name) || 0) + 1);
  }
}
const list = [...pkgs.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
console.log("external packages referenced by recovered src:");
for (const [n, c] of list) console.log("  " + n.padEnd(28) + c);
writeFileSync(join(ROOT, "app-source", "recovered-dependencies.json"), JSON.stringify(Object.fromEntries(list), null, 2));
