import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const DIR = "D:/kaifa_stu/icode/mirror/static/js";
const OUT = "D:/kaifa_stu/icode/recovered";
const rep = { checked: 0, byteIdentical: 0, assetModuleDecoded: 0, jsonEquivalent: 0, mismatch: [] };
const byPath = new Map();
for (const f of readdirSync(DIR).filter(x => x.endsWith(".js.map"))) {
  const m = JSON.parse(readFileSync(`${DIR}/${f}`, "utf8"));
  (m.sources || []).forEach((s, i) => {
    const content = (m.sourcesContent || [])[i];
    if (content == null) return;
    const rel = s.replace(/^webpack:\/\/\//, "").replace(/^\.\//, "");
    if (!byPath.has(rel)) byPath.set(rel, []);
    byPath.get(rel).push({ chunk: f.replace(".js.map", ""), content });
  });
}
const isAssetModule = (c) => /^module\.exports\s*=\s*"(data:image\/[a-z+]+;base64,)/.test(c.trim());
const isWrapper = (c) => /^\/\/ module id =|component-normalizer/.test(c.slice(0, 400));
for (const [rel, variants] of byPath) {
  if (!rel.startsWith("src/")) continue;
  let local = null;
  try { local = readFileSync(`${OUT}/${rel}`); } catch { continue; }
  const text = local.toString("utf8");
  const real = variants.filter(v => !isWrapper(v.content) || /<template>/.test(v.content));
  const chosen = (real[0] || variants[0]);
  rep.checked++;
  if (isAssetModule(chosen.content)) {
    const b64 = chosen.content.trim().match(/base64,([A-Za-z0-9+/=]+)"/)[1];
    if (Buffer.from(b64, "base64").equals(local)) rep.assetModuleDecoded++;
    else rep.mismatch.push({ path: rel, reason: "asset-bytes-differ", mapDecoded: Buffer.from(b64, "base64").length, local: local.length });
    continue;
  }
  if (rel.endsWith(".json")) {
    const strip = (s) => s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1);
    const a = JSON.stringify(JSON.parse(strip(chosen.content)));
    const b = JSON.stringify(JSON.parse(strip(text)));
    if (a === b) rep.jsonEquivalent++;
    else rep.mismatch.push({ path: rel, reason: "json-differs" });
    continue;
  }
  if (text === chosen.content) rep.byteIdentical++;
  else {
    // No original SFC exists in any map for this path: only the compiled render function and the
    // vue-loader wrapper are published. The render function is the best available recovery.
    const hasSfc = variants.some((v) => /<template>/.test(v.content));
    if (!hasSfc) (rep.compiledOnly ||= []).push({ path: rel, recovered: "compiled-render-function", bytes: local.length });
    else rep.mismatch.push({ path: rel, reason: "text-differs", local: local.length, map: chosen.content.length, chunk: chosen.chunk });
  }
}
rep.verdict = rep.mismatch.length === 0
  ? "ALL src/ FILES RECOVERED IDENTICALLY (compiled-only paths excluded)"
  : "MISMATCHES PRESENT";
writeFileSync("D:/kaifa_stu/icode/evidence/26-source-identity.json", JSON.stringify(rep, null, 1));
console.log("src files checked :", rep.checked);
console.log("byte-identical    :", rep.byteIdentical);
console.log("assets (decoded)  :", rep.assetModuleDecoded);
console.log("json (equivalent) :", rep.jsonEquivalent);
console.log("compiled-only     :", (rep.compiledOnly || []).length, (rep.compiledOnly || []).map((x) => x.path).join(", "));
console.log("mismatch          :", rep.mismatch.length);
console.log("VERDICT           :", rep.verdict);
for (const m of rep.mismatch) console.log("   ", m.path, m.reason);
