import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/05-local-loggedin.json", "utf8"));
const step = j.normalized_result.steps.at(-1);
console.log("url:", step.after_url.url);
const art = step.artifacts;
writeFileSync("./evidence/05-local-shot.png", Buffer.from(art.screenshot.value.data_base64, "base64"));
writeFileSync("./evidence/05-local-a11y.txt", art.accessibility.value.text);
console.log("=== accessibility ===");
console.log(art.accessibility.value.text.slice(0, 2600));
console.log("=== external requests (non-local) ===");
const ext = j.normalized_result.events.items.filter(x => x.kind === "request" && !x.url.url.includes("127.0.0.1:8080"));
console.log(ext.length ? ext.map(x => x.url.url).join("\n") : "(none)");
console.log("=== api xhr ===");
for (const e of j.normalized_result.events.items.filter(x => x.kind === "request" && x.resource_type === "xhr"))
  console.log("  ", e.url.url.replace("http://127.0.0.1:8080", ""));
