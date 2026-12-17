import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/06-practice.json", "utf8"));
const step = j.normalized_result.steps.at(-1);
writeFileSync("./evidence/06-practice-shot.png", Buffer.from(step.artifacts.screenshot.value.data_base64, "base64"));
console.log("url:", step.after_url.url);
console.log(step.artifacts.accessibility.value.text.slice(0, 1800));
