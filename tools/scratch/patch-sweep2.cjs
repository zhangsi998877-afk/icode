const fs = require("fs");
let s = fs.readFileSync("tools/sweep-level-render.mjs", "utf8");
s = s.replace(
`const RUN = LEVELS.length === 1 ? \`L\${String(LEVELS[0]).padStart(3,"0")}\` : (LEVELS.length ? "L" + LEVELS.map(n=>String(n).padStart(3,"0")).join("_") : "all");`,
`// The report file name has to stay short: a 120-level list joined into the name
// overflows the Windows path limit and the write fails with ENOENT.
const RUN = LEVELS.length === 1
  ? \`L\${String(LEVELS[0]).padStart(3,"0")}\`
  : (LEVELS.length ? \`L\${String(LEVELS[0]).padStart(3,"0")}-\${String(LEVELS[LEVELS.length-1]).padStart(3,"0")}\` : "all");`);
fs.writeFileSync("tools/sweep-level-render.mjs", s);
console.log("patched report name");
