const fs = require("fs");
let s = fs.readFileSync("tools/diag-level-load.mjs", "utf8");
s = s.replace(
`const errors = [], console_ = [], failed = [], notFound = [];
page.on("console", (m) => { const t = m.text(); if (m.type() === "error" || m.type() === "warning") console_.push(m.type() + ": " + t.slice(0, 400)); });
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 600)));
page.on("requestfailed", (r) => failed.push(r.method() + " " + r.url().slice(0, 200) + " :: " + (r.failure() && r.failure().errorText)));
page.on("response", (r) => { if (r.status() >= 400) notFound.push(r.status() + " " + r.url().slice(0, 200)); });`,
`const errors = [], console_ = [], failed = [], notFound = [], all = [];
page.on("console", (m) => { const t = m.text(); if (m.type() === "error" || m.type() === "warning") console_.push(m.type() + ": " + t.slice(0, 400)); });
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 600)));
page.on("requestfailed", (r) => failed.push(r.method() + " " + r.url().slice(0, 200) + " :: " + (r.failure() && r.failure().errorText)));
page.on("response", (r) => { all.push(r.status() + " " + r.request().method() + " " + r.url()); if (r.status() >= 400) notFound.push(r.status() + " " + r.url().slice(0, 200)); });
page.on("requestfinished", (r) => { const u = r.url(); if (!all.some(x => x.endsWith(" " + u))) all.push("? " + r.method() + " " + u); });`);
s = s.replace(
`fs.writeFileSync(\`evidence/119-prod-vs-local/diag-\${GAME}-L\${LEVEL}.json\`, JSON.stringify({ final, errors, console: console_, notFound, failed }, null, 1));`,
`fs.writeFileSync(\`evidence/119-prod-vs-local/diag-\${GAME}-L\${LEVEL}.json\`, JSON.stringify({ final, errors, console: console_, notFound, failed, all }, null, 1));
fs.writeFileSync(\`evidence/119-prod-vs-local/reqs-\${GAME}-L\${LEVEL}.txt\`, all.join("\\n"));`);
fs.writeFileSync("tools/diag-level-load.mjs", s);
console.log("patched diag");
