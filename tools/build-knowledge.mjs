import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const src = readFileSync(join(ROOT, "recovered/src/components/common/knowledge.vue"), "utf8");

const start = src.indexOf("knowledgeData: [");
let i = src.indexOf("[", start);
let depth = 0, end = -1;
for (let k = i; k < src.length; k++) {
  const ch = src[k];
  if (ch === "[") depth++;
  else if (ch === "]") { depth--; if (depth === 0) { end = k + 1; break; } }
}
const knowledgeData = new Function("return " + src.slice(i, end))();

let aliasMap = {};
const mi = src.indexOf("indexMap:");
if (mi >= 0) {
  const seg = src.slice(mi, src.indexOf("}", mi) + 1);
  const body = seg.slice(seg.indexOf("{") + 1, seg.lastIndexOf("}"));
  for (const line of body.split(/[,\n]/)) {
    const m = line.match(/^\s*(?:"([^"]+)"|'([^']+)'|([^\s:]+))\s*:\s*(\d+)\s*$/);
    if (m) aliasMap[m[1] ?? m[2] ?? m[3]] = Number(m[4]);
  }
}
writeFileSync(join(ROOT, "app/data/knowledge.json"), JSON.stringify({ knowledgeData, aliasMap }, null, 2));
console.log("tables:", knowledgeData.length, "rows:", knowledgeData.map(t => t.length).join(","));
console.log("aliasMap entries:", Object.keys(aliasMap).length);
console.log(JSON.stringify(aliasMap, null, 0));
