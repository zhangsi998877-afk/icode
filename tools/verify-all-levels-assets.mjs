// Comprehensive static asset integrity: ALL 41 tracks / every level's bg + music
// must resolve to a locally-served file with real bytes. No browser.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const IDE = "http://127.0.0.1:8081";
const dir = "ide-live/gameconfig";
const games = readdirSync(dir).filter(f => f.endsWith(".json")).map(f => f.replace(".json", ""));
const map = JSON.parse(readFileSync("ide-live/asset-url-map.json", "utf8"));
const byPath = new Map(map.map(r => [r.path, r]));
const want = new Map(); // resource path -> {type,games:Set,levels:count}
let levelCount = 0;
const missingCfg = [];
for (const g of games) {
  const cfg = JSON.parse(readFileSync(`${dir}/${g}.json`, "utf8"));
  const sheet = cfg.Mars_MarsSheetData || {};
  for (const k of Object.keys(sheet)) {
    const lv = sheet[k]; levelCount++;
    if (!lv) { missingCfg.push(`${g}:${k}`); continue; }
    const add = (p, type) => { if (!p) return; if (!want.has(p)) want.set(p, { type, games: new Set(), levels: 0 }); want.get(p).games.add(g); want.get(p).levels++; };
    add("bg/" + lv.bgImg, "bg");
    add("musics/" + String(lv.musicFile).replace(/\.(mp3|mp4)$/, ""), "music");
  }
}
const rows = [];
for (const [resPath, info] of want) {
  const mapRow = byPath.get(resPath + ".mp3") || byPath.get(resPath) || byPath.get(resPath + ".jpg") || byPath.get(resPath + ".png") || byPath.get(resPath + ".mp4");
  let status = 0, bytes = 0, url = mapRow ? mapRow.url : null, err = null;
  if (!url) err = "no-map-row";
  else { const r = await fetch(IDE + url); status = r.status; const buf = await r.arrayBuffer(); bytes = buf.byteLength; if (status !== 200 || bytes < 500) err = `status=${status} bytes=${bytes}`; }
  rows.push({ resPath, type: info.type, games: [...info.games], levels: info.levels, url, status, bytes, err });
}
const bad = rows.filter(r => r.err);
const bg = rows.filter(r => r.type === "bg"), mu = rows.filter(r => r.type === "music");
console.log(`tracks=${games.length} levels=${levelCount} missingLevelCfg=${missingCfg.length}`);
console.log(`distinctResources=${rows.length}  bg=${bg.length}(${bg.filter(r=>!r.err).length} ok)  music=${mu.length}(${mu.filter(r=>!r.err).length} ok)`);
for (const b of bad) console.log("  !", b.resPath, "games=" + b.games.join("/"), b.err);
writeFileSync("evidence/81-integrity/all-levels-assets.json", JSON.stringify({ games: games.length, levelCount, missingCfg, bad, pass: bad.length === 0 && missingCfg.length === 0 }, null, 1));
console.log(bad.length === 0 && missingCfg.length === 0 ? "ALL-LEVEL-ASSETS PASS" : "ALL-LEVEL-ASSETS FAIL");
process.exit(bad.length === 0 && missingCfg.length === 0 ? 0 : 1);
