import { mkdirSync, writeFileSync, copyFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const SRC = join(ROOT, "app-source/src");

const NOTE = [
  "/*",
  " * PLACEHOLDER - original SCSS source was not recoverable.",
  " *",
  " * Webpack source maps only carry JavaScript/Vue SFC content, so the original",
  " * .scss text is not present in any published *.js.map. What IS recoverable is",
  " * the fully compiled result, which this project links in public/index.html:",
  " *",
  " *   src/styles/app.compiled.css   (byte-identical to production app.css)",
  " *",
  " * All visual styling therefore renders correctly. This file exists only so",
  " * that the \\`import\\` statement in the recovered source resolves.",
  " */",
  "",
].join("\n");

const targets = [
  "components/contest/assets/css/template.scss",
  "components/contest/assets/css/wrc.scss",
  "components/contest/assets/css/index.scss",
  "style/contest.scss",
];
for (const t of targets) {
  const p = join(SRC, t);
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, NOTE, "utf8");
  console.log("stub written:", t);
}

// ensure compiled css is in place for the source project
const css = join(SRC, "styles/app.compiled.css");
if (!existsSync(css)) {
  mkdirSync(join(SRC, "styles"), { recursive: true });
  copyFileSync(join(ROOT, "app/public/static/css/app.54003dc8162d6377d9ce6ea1715a8871.css"), css);
  console.log("compiled css copied");
}
