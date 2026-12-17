import { readFileSync } from "node:fs";
const nr = JSON.parse(readFileSync("D:/kaifa_stu/icode/evidence/10-original-login.json", "utf8")).normalized_result;
const items = nr.events.items || [];
const hit = items.filter(e => /getEvent|getTime|userLogin/.test(String(e.url && e.url.url)));
for (const h of hit) {
  console.log("URL:", h.url.url);
  console.log("  method:", h.method, "status:", h.status, "type:", h.resource_type);
  const b = h.response_body;
  if (b) {
    const t = typeof b.value === "string" ? b.value : JSON.stringify(b.value);
    console.log("  body:", t.slice(0, 600));
  } else console.log("  body: (none)");
}
console.log("--- all xhr urls ---");
for (const e of items.filter(x => x.resource_type === "xhr")) console.log("  ", e.url.url);
