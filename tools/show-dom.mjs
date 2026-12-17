import { readFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/24-2026final-dom.json", "utf8"));
const t = j.normalized_result.steps.at(-1).artifacts.dom.value.text;
const body = t.slice(t.indexOf("<body"));
console.log("title:", (t.match(/<title>(.*?)<\/title>/) || [])[1]);
const clean = body.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, "[PNG]");
console.log(clean.slice(0, 2800));
