import { writeFileSync, mkdirSync } from "node:fs";
const B = "https://service.icode.org.cn";
const H = { Origin: "https://c.icode.org.cn", Accept: "application/json" };
const DIR = "D:/kaifa_stu/icode/evidence/21-live-payloads";
mkdirSync(DIR, { recursive: true });

const channels = ["learn_2026","2026","2026_final","2026_global","teacher","wrc","wrc_learn","israel2026","mgtv","mgtv_semi","mgtv_final","vn"];
const gameIds = [26117701,26117702,26117711,26117712,26117721,26117722];

async function grab(name, path) {
  const t0 = Date.now();
  try {
    const r = await fetch(B + "/" + path, { headers: H, signal: AbortSignal.timeout(60000) });
    const txt = await r.text();
    writeFileSync(`${DIR}/${name}.json`, txt);
    let code = null, title = "";
    try { const j = JSON.parse(txt); code = j.code; if (j.data) title = j.data.eventTitle || j.data.aliasName || j.data.gameName || ""; } catch {}
    console.log(String(r.status).padEnd(4), String(code).padEnd(6), (Date.now()-t0+"ms").padEnd(8), name.padEnd(28), String(title).slice(0,42));
    return true;
  } catch (e) { console.log("ERR ", name, String(e.message||e).slice(0,50)); return false; }
}

const tasks = [
  ...channels.map(c => [`event__${c}`, `event/getEvent?channel=${c}`]),
  ...gameIds.map(g => [`gameinfo__${g}`, `game/queryGameInfo?gameId=${g}`]),
];
const CONC = 8;
for (let i = 0; i < tasks.length; i += CONC) await Promise.all(tasks.slice(i, i+CONC).map(t => grab(t[0], t[1])));
console.log("\ndone ->", DIR);
