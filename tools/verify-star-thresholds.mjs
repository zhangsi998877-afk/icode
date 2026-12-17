// Per-level star-judging completeness: calculateCurStar needs each level's
// configLine (MinLine) and configStep (MinStep) to award 2nd/3rd stars.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const dir = "ide-live/gameconfig";
const games = readdirSync(dir).filter(f => f.endsWith(".json"));
let total = 0; const noStep = [], noLine = [], noRaw = [];
for (const f of games) {
  const g = f.replace(".json", "");
  const cfg = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  for (const k of Object.keys(cfg.Mars_MarsSheetData || {})) {
    total++;
    const lv = cfg.Mars_MarsSheetData[k];
    if (lv.MinStep === undefined || lv.MinStep === null || lv.MinStep === "") noStep.push(`${g}:${k}`);
    if (lv.MinLine === undefined || lv.MinLine === null || lv.MinLine === "") noLine.push(`${g}:${k}`);
    if (lv.rawLevel === undefined || lv.rawLevel === null) noRaw.push(`${g}:${k}`);
  }
}
console.log(`levels=${total} missingMinStep(configStep)=${noStep.length} missingMinLine(configLine)=${noLine.length} missingRawLevel(map)=${noRaw.length}`);
if (noStep.length) console.log("  noStep sample:", noStep.slice(0,10).join(","));
if (noLine.length) console.log("  noLine sample:", noLine.slice(0,10).join(","));
if (noRaw.length) console.log("  noRaw sample:", noRaw.slice(0,10).join(","));
writeFileSync("evidence/81-integrity/star-thresholds.json", JSON.stringify({ total, noStep, noLine, noRaw, pass: noStep.length===0 && noLine.length===0 && noRaw.length===0 }, null, 1));
console.log(noStep.length===0 && noLine.length===0 && noRaw.length===0 ? "STAR-THRESHOLDS PASS (每关都有星数阈值)" : "STAR-THRESHOLDS 存在缺失");
