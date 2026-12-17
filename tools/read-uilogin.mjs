import { readFileSync, writeFileSync } from "node:fs";
const j = JSON.parse(readFileSync("./evidence/07-ui-login.json", "utf8"));
const nr = j.normalized_result;
const steps = nr.steps || [];
console.log("step count:", steps.length);
for (const s of steps) console.log("  step", s.step_id, s.kind, "->", s.after_url && s.after_url.url);
const last = steps.at(-1);
console.log("final url:", last && last.after_url && last.after_url.url);
if (last && last.artifacts && last.artifacts.screenshot)
  writeFileSync("./evidence/07-ui-login-shot.png", Buffer.from(last.artifacts.screenshot.value.data_base64, "base64"));
if (last && last.artifacts && last.artifacts.accessibility)
  writeFileSync("./evidence/07-ui-login-a11y.txt", last.artifacts.accessibility.value.text);
console.log("=== accessibility (first 2500) ===");
console.log(last && last.artifacts && last.artifacts.accessibility ? last.artifacts.accessibility.value.text.slice(0, 2500) : "(none)");
console.log("=== external requests (non-local) ===");
const reqs = (nr.events && nr.events.items ? nr.events.items : []).filter(x => x.kind === "request");
const ext = reqs.filter(x => !String(x.url && x.url.url).includes("127.0.0.1:8080"));
console.log(ext.length ? ext.map(x => x.url.url).join("\n") : "(none)");
console.log("=== api xhr ===");
for (const e of reqs.filter(x => x.resource_type === "xhr")) console.log("  ", String(e.url.url).replace("http://127.0.0.1:8080", ""));
