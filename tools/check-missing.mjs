import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, extname, basename } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const OUT = join(ROOT, "app-source");
const SRC = join(OUT, "src");
const EXTS = ["", ".js", ".vue", ".json", ".scss", ".css", ".png", ".jpg", ".svg"];

function resolveLocal(spec) {
  const base = join(SRC, spec.slice(2));
  for (const e of EXTS) if (existsSync(base + e)) return base + e;
  return null;
}

const missing = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(vue|js)$/.test(name)) {
      const text = readFileSync(p, "utf8");
      const re = /(?:from\s+|import\s+)["']([@.][^"']*)["']/g;
      let m;
      while ((m = re.exec(text))) {
        const spec = m[1];
        if (spec.startsWith("@/") && !resolveLocal(spec)) {
          missing.push({ from: p.slice(OUT.length + 1).replace(/\\/g, "/"), spec });
        }
      }
    }
  }
}
walk(SRC);

const uniq = [...new Set(missing.map((m) => m.spec))];
writeFileSync(join(OUT, "missing-local-imports.json"), JSON.stringify(missing, null, 2));
console.log("unresolved @/ imports:", missing.length, "unique:", uniq.length);
for (const s of uniq) console.log("  " + s);
