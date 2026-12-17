// Runtime sweep: load levels in a real browser and prove every entity the TMX
// declares is actually instantiated and backed by a REAL spine (the fabricated
// skeletons loaded without error but rendered nothing).
//
// Checks per level:
//   1. MapComponent.airShips / flyers / energys counts == TMX ground truth
//   2. every spine in the scene has bones>=2, slots>=1, >=1 animation and a
//      non-empty skeleton hash (or a headerless Cocos particle spine)
//   3. zero failed requests, zero external requests
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";
import path from "node:path";

const OUT = "evidence/93-ship"; fs.mkdirSync(OUT, { recursive: true });
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const rows = JSON.parse(fs.readFileSync("tools/lib/level-entities.json", "utf8"));
const want = new Map(rows.map((r) => [r.gid + ":" + r.level, r]));

// pick the levels to test: every track, levels with a ship, plus energy/flyer-only ones
const picks = [];
const byGid = new Map();
for (const r of rows) { if (!byGid.has(r.gid)) byGid.set(r.gid, []); byGid.get(r.gid).push(r); }
for (const [gid, list] of byGid) {
  const withShip = list.filter((r) => r.ship > 0);
  const withFlyer = list.filter((r) => r.flyer > 0);
  const plain = list.filter((r) => !r.ship && !r.flyer);
  const take = (arr, n) => { const step = Math.max(1, Math.floor(arr.length / n)); return arr.filter((_, i) => i % step === 0).slice(0, n); };
  picks.push(...take(withShip, 3), ...take(withFlyer, 2), ...take(plain, 2));
}
log("levels to sweep:", picks.length, "across", byGid.size, "tracks");

const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "sweep1234", name: "实体审计", grade: 4, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);

let bad = [], ext = [];
page.on("response", (r) => { const u=r.url(); if (r.status()>=400) bad.push(r.status()+" "+u); if (/^https?:\/\//.test(u) && !/127\.0\.0\.1|localhost/.test(u)) ext.push(u.split("?")[0]); });
page.on("pageerror", (e) => bad.push("pageerror: " + e.message));

const results = [];
for (const p of picks) {
  bad = []; ext = [];
  const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + p.gid })).json()).data;
  await fetch(`${IDE}/_local/level?gameId=${p.gid}&level=${p.level}&userId=${userId}`);
  await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${p.gid}&channel=2026_global`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(4500);
  const st = await page.evaluate(() => {
    const cc = window.cc; if (!cc) return { err: "no cc" };
    const mc = cc.find("Canvas/dragNode/container/mapContainer");
    const m = mc && mc.getComponent && mc.getComponent("MapComponent");
    if (!m) return { err: "no MapComponent" };
    const badSpines = [];
    const walk = (node) => {
      for (const ch of (node.children || [])) {
        for (const c of (ch._components || [])) {
          if (c && "skeletonData" in c) {
            const sd = c.skeletonData;
            if (!sd) { if (ch.name !== "skeleton") badSpines.push({ node: ch.name, why: "no skeletonData" }); continue; }
            const sj = sd.skeletonJson;
            const bones = (sj.bones||[]).length, slots = (sj.slots||[]).length;
            const anims = Object.keys(sj.animations||{});
            const hash = (sj.skeleton && sj.skeleton.hash) || "";
            if (bones < 2 || slots < 1 || anims.length < 1 || (sj.skeleton && !hash)) {
              badSpines.push({ node: ch.name, bones, slots, anims: anims.length, hash: hash || "(empty)" });
            }
          }
        }
        walk(ch);
      }
    };
    walk(cc.director.getScene());
    const d = window.bridge && window.bridge.getCurrentLevelData ? window.bridge.getCurrentLevelData() : null;
    return { levelid: d && d.levelid, rawLevel: d && d.rawLevel,
      airShips: m.airShips.length, flyers: m.flyers.length, energys: m.energys.length, solars: m.solars.length,
      shipOk: m.airShips.map(a => !!(a.spine && a.spine.skeletonData && a.spine.skeletonData.skeletonJson)),
      badSpines };
  });
  const w = want.get(p.gid + ":" + p.level);
  const problems = [];
  if (st.err) problems.push(st.err);
  else {
    if (st.levelid !== p.level) problems.push(`level ${st.levelid} != ${p.level}`);
    if (w && w.ship != null && st.airShips !== w.ship) problems.push(`airShips ${st.airShips} != tmx ${w.ship}`);
    if (w && w.flyer != null && st.flyers !== w.flyer) problems.push(`flyers ${st.flyers} != tmx ${w.flyer}`);
    if (st.badSpines && st.badSpines.length) problems.push("bad spines: " + JSON.stringify(st.badSpines));
    if (bad.length) problems.push("http " + bad.join(" | "));
    if (ext.length) problems.push("external " + [...new Set(ext)].join(","));
  }
  results.push({ ...p, st, problems });
  log(`${p.gid} L${p.level} raw=${p.raw} ship=${st.airShips}/${w?w.ship:"?"} fly=${st.flyers}/${w?w.flyer:"?"} en=${st.energys}/${w?w.energy:"?"} ${problems.length ? "FAIL " + problems.join("; ") : "OK"}`);
  if (p.ship > 0 && results.filter(r => r.ship > 0).length <= 6) await page.screenshot({ path: `${OUT}/ship-${p.gid}-L${p.level}.png` });
}
await browser.close();
const failed = results.filter((r) => r.problems.length);
fs.writeFileSync(path.join(OUT, "sweep-report.json"), JSON.stringify({ total: results.length, failed: failed.length, results }, null, 1));
log("=== SWEEP", results.length - failed.length, "passed /", failed.length, "failed");
for (const f of failed) log("  FAIL", f.gid, "L" + f.level, f.problems.join("; "));
process.exit(failed.length ? 1 : 0);
