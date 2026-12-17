import { readFileSync, readdirSync } from "node:fs";
const dir = "D:/kaifa_stu/icode/mirror/static/js";
const targets = [
  "src/components/contest/template/login.vue",
  "src/components/contest/template/userIndex.vue",
  "src/components/contest/template/main.vue",
  "src/components/contest/template/compete-Pre.vue",
  "src/service/HttpService.js",
  "src/utils/domain.js",
  "src/utils/error.js",
];
const hits = {};
for (const f of readdirSync(dir).filter(x => x.endsWith(".js.map"))) {
  const m = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  const idx = new Set(m.sources.map((s, i) => [s, i]));
  for (const t of targets) {
    for (const s of m.sources) {
      if (s.replace(/^\.\.\//, "").endsWith(t) || s.endsWith(t)) {
        (hits[t] ||= []).push({ chunk: f.replace(".js.map", ""), source: s, bytes: (m.sourcesContent || [])[m.sources.indexOf(s)]?.length || 0 });
      }
    }
  }
}
for (const t of targets) {
  const h = hits[t] || [];
  console.log(`\n### ${t}`);
  for (const x of h) console.log(`   ${x.chunk}  <- ${x.source}  (${x.bytes} bytes)`);
  if (!h.length) console.log("   (not found)");
}
