const fs = require("fs");
let s = fs.readFileSync("tools/compare-prod-local.mjs", "utf8");
s = s.replace(
`const prod = await runProd();`,
`// PROD=0 gives a LOCAL-vs-LOCAL control: the same page loaded twice. Any
// difference it reports is animation timing / non-determinism, not a
// local-vs-production gap.
const prod = process.env.PROD === "0" ? await runLocal() : await runProd();`);
fs.writeFileSync("tools/compare-prod-local.mjs", s);
console.log("patched");
