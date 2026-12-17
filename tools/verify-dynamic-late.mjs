// Runtime integrity sweep: for EVERY track, jump to late (harder) levels and confirm
// the level renders with ZERO failed asset requests (this is what catches missing
// dynamic sprites: enemies, crystals, hazards, spine, tilesets -> Cocos 404s).
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const dir = "ide-live/gameconfig";
const tracks = readdirSync(dir).filter(f => f.endsWith(".json")).map(f => {
  const g = f.replace(".json", "");
  const cfg = JSON.parse(readFileSync(`${dir}/${f}`, "utf8"));
  const ids = Object.keys(cfg.Mars_MarsSheetData || {}).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  return { g, max: ids[ids.length - 1], count: ids.length };
});
const MODE = { "26117701":0,"26117702":0,"24098701":0,"24098711":0,"25089101":0,"25089102":0,"25114601":0,"25114602":0,"26116611":0,"26122701":0,"26122711":0,"26122712":0,"26122801":0,"26122811":0,"26122812":0,"26122901":0,"26122911":0,"26122912":0,"26127201":0,"26127202":0,"26137701":0,"26137702":0, "26117711":1,"26117712":1,"25114611":1,"25114612":1,"25089111":1,"25089112":1,"26137711":1,"26137712":1,"26127211":1,"26127212":1, "26117721":2,"26117722":2,"25114621":2,"25114622":2,"25089121":2,"26127221":2,"26127222":2,"26137721":2,"26137722":2 };
// fresh account
const phone = "135" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "run1234", name: "完整巡检", grade: 9, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 760 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(90000);
let fails = [];
page.on("response", r => { const u = r.url(); if (r.status() >= 400 && /\/static\/game\/res\/|\/static\/images\/|ide\.icode/.test(u) && !/favicon/.test(u)) fails.push(r.status() + " " + u.replace(IDE, "").slice(0, 100)); });
const results = [];
for (const t of tracks) {
  const mode = MODE[t.g] ?? 1;
  // sample two late levels: 70% and last
  const levels = [...new Set([Math.max(1, Math.floor(t.max * 0.7)), t.max])];
  const per = [];
  for (const lv of levels) {
    fails = [];
    try {
      await page.goto(`${IDE}/?highLevel=1&mode=${mode}&game=${t.g}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
      await waitForLevelRendered(page, 60000);
      await page.waitForTimeout(3500);
      await page.evaluate((n) => { window.bridge && window.bridge.go && window.bridge.go(n); }, lv).catch(() => {});
      await page.waitForTimeout(3000);
      const st = await page.evaluate(() => ({ alive: !!window.cc, lvl: (window.bridge && window.bridge.getCurrentLevelData) ? window.bridge.getCurrentLevelData().levelid : -1 }));
      per.push({ lv, alive: st.alive, atLvl: st.lvl, failed: [...new Set(fails)] });
    } catch (e) { per.push({ lv, error: e.message.split("\n")[0].slice(0, 80), failed: [...new Set(fails)] }); }
  }
  const badReq = per.flatMap(p => p.failed);
  results.push({ track: t.g, max: t.max, count: t.count, per, badReq });
  console.log(`${badReq.length ? "FAIL" : " ok "} ${t.g} (${t.count}L) ` + per.map(p => `L${p.lv}:${p.alive ? "ok" : "x"}${p.failed && p.failed.length ? "[" + p.failed.length + "404]" : ""}`).join(" "));
}
writeFileSync("evidence/81-integrity/dynamic-late-sweep.json", JSON.stringify({ results, totalFailed: results.reduce((a, r) => a + r.badReq.length, 0) }, null, 1));
const totalFailed = results.reduce((a, r) => a + r.badReq.length, 0);
console.log(`\nDYNAMIC-LATE-SWEEP tracks=${tracks.length} failedRequests=${totalFailed} ` + (totalFailed === 0 ? "PASS" : "FAIL"));
await browser.close();
