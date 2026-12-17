import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const md5 = (s) => createHash("md5").update(String(s)).digest("hex");
const B = "http://127.0.0.1:8080";
let cookie = "";
async function call(p, o = {}) {
  const h = { ...(o.headers || {}) };
  if (cookie) h.cookie = cookie;
  const r = await fetch(B + p, { ...o, headers: h, redirect: "manual" });
  const sc = r.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  const t = await r.text();
  try { return JSON.parse(t); } catch { return { raw: t.slice(0, 200) }; }
}
const evr = await call("/event/getEvent?channel=learn_2026");
const evc = (evr && evr.data && evr.data.eventCode) || "";
const li = await call("/user/channel/userLogin", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ email: "student@local.test", password: md5("123456"), eventCode: evc }).toString() });
console.log("login code=", li.code, "cookie?", !!cookie);

const games = JSON.parse(readFileSync("./app/data/live/games.json", "utf8"));
const ids = Object.keys(games);
console.log("tracks:", ids.length);
let total = 0, allLeak = 0, bad = 0;
for (const id of ids) {
  const g = games[id] || {};
  const lv = await call(`/practice/levels?channel=learn_2026&gameId=${id}`);
  const d = (lv && lv.data) || {};
  const levels = d.levels || [];
  const byTier = {}; let leak = 0;
  for (const L of levels) { byTier[L.tier] = (byTier[L.tier] || 0) + 1; if (L.answer !== undefined || L.tests !== undefined) leak++; }
  const f = levels[0] || {}; const l = levels[levels.length - 1] || {};
  total += levels.length; allLeak += leak;
  if (levels.length !== 120 || d.maxLevel !== 120 || leak) bad++;
  console.log(`  id=${id} kind=${d.kind} alias=${d.aliasName} max=${d.maxLevel} got=${levels.length} tiers=${JSON.stringify(byTier)} leak=${leak}`);
  console.log(`     L1   ${f.id} [${f.tier}/${f.category}] ${String(f.task).slice(0, 44)}`);
  console.log(`     L120 ${l.id} [${l.tier}/${l.category}] ${String(l.task).slice(0, 44)}`);
}
console.log(`TOTAL levels=${total} leaks=${allLeak} badTracks=${bad}`);
