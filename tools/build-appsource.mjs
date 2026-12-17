import { cpSync, existsSync, mkdirSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const REC = join(ROOT, "recovered");
const OUT = join(ROOT, "app-source");

mkdirSync(join(OUT, "src"), { recursive: true });
mkdirSync(join(OUT, "public"), { recursive: true });

// 1. recovered source tree (only src/, excluding nothing)
cpSync(join(REC, "src"), join(OUT, "src"), { recursive: true });

// 2. exact compiled stylesheet recovered from the production bundle
mkdirSync(join(OUT, "src/styles"), { recursive: true });
cpSync(join(ROOT, "app/public/static/css/app.54003dc8162d6377d9ce6ea1715a8871.css"),
       join(OUT, "src/styles/app.compiled.css"));

// 3. index.html
cpSync(join(ROOT, "app/public/index.html"), join(OUT, "public/index.html"));

// 4. report which imported local files were NOT recovered
const missing = [];
function walk(dir) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(vue|js)$/.test(e)) {
      const t = readFileSafe(p);
      const re = /(?:from\s+|import\s+)["']([@.][^"']*)["']/g;
      let m;
      while ((m = re.exec(t))) {
        const spec = m[1];
        if (spec.startsWith("@/")) {
          const base = join(OUT, "src", spec.slice(2));
          if (!existsSync(base) && !existsSync(base + ".js") && !existsSync(base + ".vue") && !existsSync(base + ".json") && !existsSync(base + ".scss")) {
            missing.push({ from: p.slice(OUT.length + 1), spec });
          }
        }
      }
    }
  }
}
function readFileSafe(p) { try { return require("node:fs").readFileSync(p, "utf8"); } catch { return ""; } }
walk(join(OUT, "src"));

writeFileSync(join(OUT, "missing-local-imports.json"), JSON.stringify(missing, null, 2));
console.log("missing local imports:", missing.length);
const uniq = [...new Set(missing.map((m) => m.spec))];
for (const s of uniq) console.log("  " + s);

