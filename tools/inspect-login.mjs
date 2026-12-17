import { readFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/07a.json", "utf8"));
const dom = j.normalized_result.steps.at(-1).artifacts.dom.value.text;
const inputs = [...dom.matchAll(/<input[^>]*>/g)].map(m => m[0]);
console.log("inputs found:", inputs.length);
inputs.forEach(i => console.log("  " + i));
const btns = [...dom.matchAll(/<button[^>]*class="[^"]*"[^>]*>/g)].map(m => m[0]);
console.log("buttons:"); btns.slice(0, 8).forEach(b => console.log("  " + b));
