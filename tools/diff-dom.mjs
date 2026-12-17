import { readFileSync, writeFileSync } from "node:fs";
const get = (f) => {
  const nr = JSON.parse(readFileSync(`D:/kaifa_stu/icode/evidence/${f}.json`, "utf8")).normalized_result;
  const step = nr.steps.at(-1);
  const art = step.artifacts || {};
  return {
    url: step.after_url && step.after_url.url,
    dom: art.dom ? art.dom.value.text : "",
    keys: Object.keys(art),
    events: nr.events ? Object.keys(nr.events) : null,
    eventCount: nr.events && nr.events.items ? nr.events.items.length : 0,
  };
};
const a = get("10-original-login");
const b = get("11-local-login");
console.log("ORIGINAL url:", a.url);
console.log("LOCAL    url:", b.url);
console.log("artifacts:", JSON.stringify(a.keys), JSON.stringify(b.keys));
console.log("events bucket:", JSON.stringify(a.events), "items:", a.eventCount, "|", JSON.stringify(b.events), "items:", b.eventCount);
writeFileSync("D:/kaifa_stu/icode/evidence/13-original-login.dom.html", a.dom);
writeFileSync("D:/kaifa_stu/icode/evidence/13-local-login.dom.html", b.dom);
console.log("dom bytes: original", a.dom.length, "local", b.dom.length);
