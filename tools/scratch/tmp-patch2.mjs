import fs from "node:fs";
const p = "D:/kaifa_stu/icode/tools/fetch-authentic-assets.mjs";
let s = fs.readFileSync(p, "utf8");
const anchor = `fs.writeFileSync(path.join(ROOT, "tools", "lib", "authentic-asset-report.json"), JSON.stringify(report, null, 1));`;
if (!s.includes(anchor)) { console.error("ANCHOR MISSING"); process.exit(1); }
const block = `// ---- C) every texture referenced by a spine must exist locally ------------
console.log("\\nchecking spine texture references...");
let texFetched = 0; const texMissing = []; const seenTex = new Set();
for (const [p, list] of Object.entries(byPath)) {
  if (!/skeleton\\.json$/.test(p)) continue;
  for (const b of list) {
    const ip = importPath(dash(decodeUuid(b.tok)));
    if (!fs.existsSync(ip)) continue;
    let j; try { j = JSON.parse(fs.readFileSync(ip, "utf8")); } catch { continue; }
    for (const t of (j.textures || [])) {
      const tok = t.__uuid__; if (!tok || seenTex.has(tok)) continue; seenTex.add(tok);
      const tu = dash(decodeUuid(tok));
      const tip = importPath(tu), trp = rawPath(tu, "png");
      if (fs.existsSync(tip) && fs.existsSync(trp)) continue;
      const r1 = await get("/static/game/res/import/" + tu.slice(0,2) + "/" + tu + ".json");
      if (r1.status === 200 && !DRY) { fs.mkdirSync(path.dirname(tip), { recursive: true }); fs.writeFileSync(tip, r1.body); }
      const r2 = await get("/static/game/res/raw-assets/" + tu.slice(0,2) + "/" + tu + ".png");
      if (r2.status === 200 && !DRY) { fs.mkdirSync(path.dirname(trp), { recursive: true }); fs.writeFileSync(trp, r2.body); }
      if (r1.status === 200 || r2.status === 200) { texFetched++; console.log("  tex OK ", tu, "import", r1.status, "raw", r2.status); }
      else { texMissing.push(tu); console.log("  tex MISS", tu); }
    }
  }
}
report.texturesFetched = texFetched; report.texturesMissing = texMissing;
console.log("textures fetched:", texFetched, " missing:", texMissing.length);

`;
s = s.replace(anchor, block + anchor);
fs.writeFileSync(p, s);
console.log("step C inserted");
