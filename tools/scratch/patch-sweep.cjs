const fs = require("fs");
let s = fs.readFileSync("tools/sweep-level-render.mjs", "utf8");
s = s.replace(
`const RUN = LEVELS.length === 1 ? \`L\${String(LEVELS[0]).padStart(3,"0")}\` : "all";`,
`// A subset run must not overwrite the full-track report: report-all.json is
// what the catalogue summary reads, and a 3-level run used to clobber it.
const RUN = LEVELS.length === 1 ? \`L\${String(LEVELS[0]).padStart(3,"0")}\` : (LEVELS.length ? "L" + LEVELS.map(n=>String(n).padStart(3,"0")).join("_") : "all");`);
fs.writeFileSync("tools/sweep-level-render.mjs", s);
console.log("patched sweep report name");
