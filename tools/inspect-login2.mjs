import { readFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/07a.json", "utf8"));
const dom = j.normalized_result.steps.at(-1).artifacts.dom.value.text;
for (const m of dom.matchAll(/<div[^>]*class="[^"]*login[^"]*"[^>]*>/g)) console.log("DIV:", m[0].slice(0, 160));
const i = dom.indexOf('type="password"');
console.log("--- context around password input ---");
console.log(dom.slice(Math.max(0, i - 700), i + 900).replace(/></g, ">\n<"));
