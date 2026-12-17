import { copyFileSync, existsSync, unlinkSync, readdirSync } from "node:fs";
import { join } from "node:path";
const S = "./app/public/static";
copyFileSync(join(S, "css/app.css"), join(S, "css/app.54003dc8162d6377d9ce6ea1715a8871.css"));
for (const f of ["app.js", "vendor.js", "manifest.js"]) {
  const p = join(S, "js", f);
  if (existsSync(p)) { unlinkSync(p); console.log("removed dup", f); }
}
console.log("css:", readdirSync(join(S, "css")));
console.log("core js:", readdirSync(join(S, "js")).filter((n) => /^(app|vendor|manifest)\./.test(n)));
