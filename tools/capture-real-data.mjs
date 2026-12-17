import { writeFileSync } from "node:fs";
const B = "https://service.icode.org.cn";
const H = { Origin: "https://c.icode.org.cn", Accept: "application/json" };
async function get(id, p) {
  const t0 = Date.now();
  try {
    const r = await fetch(B + "/" + p, { headers: H, signal: AbortSignal.timeout(60000) });
    const txt = await r.text();
    writeFileSync("D:/kaifa_stu/icode/evidence/20-real-" + id + ".json", txt);
    console.log(id, "->", r.status, (Date.now()-t0)+"ms", txt.length + " bytes");
    return txt;
  } catch (e) { console.log(id, "ERR", String(e.message||e)); return null; }
}
const s = await get("schools", "mobile/querySchoolMsg");
if (s) { try { const j = JSON.parse(s); console.log("   schools:", (j.data||[]).length, "first:", JSON.stringify((j.data||[])[0])); } catch {} }
const g = await get("gameinfo-26117701", "game/queryGameInfo?gameId=26117701");
if (g) { try { const j = JSON.parse(g); console.log("   gameInfo keys:", Object.keys(j.data||{}).join(", ")); } catch {} }
