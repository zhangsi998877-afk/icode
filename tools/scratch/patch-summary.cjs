const fs = require("fs");
let s = fs.readFileSync("tools/summarize-sweeps.mjs", "utf8");
s = s.replace(
`  const blank = res.filter((x) => (x.coverage !== undefined) && x.coverage < 0.02);`,
`  // the sweep records the painted-area fraction as terrainCoverage; a level that
  // renders almost nothing is a failed render, not a successful empty level.
  const blank = res.filter((x) => (x.terrainCoverage !== undefined) && x.terrainCoverage < 0.02);`);
fs.writeFileSync("tools/summarize-sweeps.mjs", s);
console.log("patched summarize");
