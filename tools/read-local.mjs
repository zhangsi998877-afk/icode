import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/04-local-capture.json", "utf8"));
const step = j.normalized_result.steps.at(-1);
console.log("after_url:", JSON.stringify(step.after_url));
const art = step.artifacts;
for (const [k, v] of Object.entries(art)) {
  if (v?.value?.text) { writeFileSync(`./evidence/04-local-${k}.txt`, v.value.text); console.log("saved", k, v.value.bytes); }
  if (k === "screenshot") { writeFileSync("./evidence/04-local-shot.png", Buffer.from(v.value.data_base64, "base64")); console.log("saved screenshot", v.value.bytes); }
}
console.log("=== accessibility ===");
console.log(art.accessibility?.value?.text?.slice(0, 1200));
console.log("=== requests ===");
for (const e of j.normalized_result.events.items.filter(x => x.kind === "request")) {
  console.log(" ", e.resource_type, e.status, e.url.url.replace("http://127.0.0.1:8080", ""));
}
