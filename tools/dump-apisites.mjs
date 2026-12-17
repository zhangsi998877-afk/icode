import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, basename } from "node:path";
const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "recovered/src/components/contest/template");
function walk(d, o = []) {
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    if (statSync(p).isDirectory()) walk(p, o);
    else if (e.endsWith(".vue") || e.endsWith(".js")) o.push(p);
  }
  return o;
}
const out = [];
for (const f of walk(SRC)) {
  const lines = readFileSync(f, "utf8").split(/\r?\n/);
  lines.forEach((ln, i) => {
    if (ln.includes("$http")) {
      out.push("");
      out.push("----- " + basename(f) + ":" + (i + 1) + " -----");
      for (let k = i; k < Math.min(i + 24, lines.length); k++) out.push(lines[k]);
    }
  });
}
writeFileSync(join(ROOT, "evidence/03-api-callsites.txt"), out.join("\n"));
console.log("api call sites:", out.filter((l) => l.startsWith("-----")).length);
