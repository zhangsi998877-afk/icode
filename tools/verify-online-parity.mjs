// Online vs local, same level, same account class: proves the local render is
// identical to production (not just "looks plausible").
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";

const GAME = process.env.G || "26117711";
const MODE = process.env.MODE || "1";
const CH = process.env.CH || "2026_global";
const OUT = "evidence/93-ship/online-vs-local"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const capture = async (page, label) => {
  const st = await page.evaluate(() => {
    const cc = window.cc; if (!cc) return { err: "no cc" };
    const mc = cc.find("Canvas/dragNode/container/mapContainer");
    const m = mc && mc.getComponent && mc.getComponent("MapComponent");
    const d = window.bridge && window.bridge.getCurrentLevelData ? window.bridge.getCurrentLevelData() : null;
    const spines = [];
    const walk = (n) => { for (const ch of (n.children||[])) { for (const c of (ch._components||[])) { if (c && "skeletonData" in c && c.skeletonData) { const sj=c.skeletonData.skeletonJson; spines.push({ node: ch.name, hash:(sj.skeleton&&sj.skeleton.hash)||"(none)", bones:(sj.bones||[]).length, slots:(sj.slots||[]).length, anims:Object.keys(sj.animations||{}).length }); } } walk(ch); } };
    walk(cc.director.getScene());
    return { levelid: d&&d.levelid, rawLevel: d&&d.rawLevel,
      airShips: m?m.airShips.length:null, flyers: m?m.flyers.length:null, energys: m?m.energys.length:null,
      airShipSpines: m?m.airShips.map(a=>{const sj=a.spine&&a.spine.skeletonData&&a.spine.skeletonData.skeletonJson; return {hash:(sj.skeleton&&sj.skeleton.hash)||"(none)", bones:(sj.bones||[]).length, slots:(sj.slots||[]).length, anims:Object.keys(sj.animations||{}).length};}):null,
      spines };
  });
  return st;
};

const browser = await launchIdeBrowser({ headless: true });
const results = { game: GAME };

// ---------------- ONLINE ----------------
{
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  const md5 = (v) => crypto.createHash("md5").update(v).digest("hex");
  const r = await fetch("https://service.icode.org.cn/user/userLogin", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", Origin: "https://c.icode.org.cn" },
    body: new URLSearchParams({ email: process.env.ICODE_ACCT, password: md5(process.env.ICODE_PW) }).toString(),
  });
  const lines = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("set-cookie")];
  const jar = [];
  for (const line of lines) { if (!line) continue; const first = line.split(";")[0]; const i = first.indexOf("="); if (i < 1) continue; const name = first.slice(0,i).trim(), value = first.slice(i+1).trim(); if (!value) continue; jar.push({ name, value, domain: ".icode.org.cn", path: "/", secure: true, sameSite: "None" }); }
  // The IDE authenticates with the USERID cookie on .icode.org.cn plus the
  // SESSION/SERVERID pair on service.icode.org.cn. A fresh login only refreshes
  // the service cookies, so keep the captured USERID and merge both.
  const saved = JSON.parse(fs.readFileSync("ide-live/storage-state.json", "utf8"));
  for (const c of saved.cookies) if (c.name === "USERID") jar.push({ name: c.name, value: c.value, domain: c.domain, path: c.path, secure: true, sameSite: "None" });
  await ctx.addCookies(jar);
  log("online login cookies:", jar.map((c) => c.name).join(","));
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(150000);
  const bad = [];
  page.on("response", (r2) => { if (r2.status() >= 400) bad.push(r2.status() + " " + r2.url()); });
  await page.goto(`https://ide.icode.org.cn/?highLevel=1&mode=${MODE}&game=${GAME}&channel=${CH}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 120000);
  await page.waitForTimeout(9000);
  results.online = await capture(page, "online");
  results.online.failed = bad;
  await page.screenshot({ path: path.join(OUT, "online.png") });
  log("online:", JSON.stringify({ level: results.online.levelid, raw: results.online.rawLevel, airShips: results.online.airShips, ship: results.online.airShipSpines }));
  await ctx.close();
}

// ---------------- LOCAL ----------------
{
  const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
  const phone = "138" + String(Date.now()).slice(-8);
  const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, password: "cmp1234", name: "线上对比", grade: 4, language: "python" }) });
  const rb = await reg.json();
  const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
  const userId = rb.data.userId;
  const lv = results.online.levelid || 1;
  await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${lv}&userId=${userId}`);
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(150000);
  const bad = [];
  page.on("response", (r2) => { if (r2.status() >= 400) bad.push(r2.status() + " " + r2.url()); });
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=${CH}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 120000);
  await page.waitForTimeout(9000);
  results.local = await capture(page, "local");
  results.local.failed = bad;
  await page.screenshot({ path: path.join(OUT, "local.png") });
  log("local :", JSON.stringify({ level: results.local.levelid, raw: results.local.rawLevel, airShips: results.local.airShips, ship: results.local.airShipSpines }));
  await ctx.close();
}

fs.writeFileSync(path.join(OUT, "compare.json"), JSON.stringify(results, null, 1));
const o = results.online, l = results.local;
const checks = [
  ["level id", o.levelid === l.levelid, o.levelid + " vs " + l.levelid],
  ["raw level (tmx)", o.rawLevel === l.rawLevel, o.rawLevel + " vs " + l.rawLevel],
  ["airShip count", o.airShips === l.airShips, o.airShips + " vs " + l.airShips],
  ["flyer count", o.flyers === l.flyers, o.flyers + " vs " + l.flyers],
  ["energy count", o.energys === l.energys, o.energys + " vs " + l.energys],
  ["airShip spine hash", JSON.stringify(o.airShipSpines) === JSON.stringify(l.airShipSpines), JSON.stringify(o.airShipSpines) + " vs " + JSON.stringify(l.airShipSpines)],
  ["online no failed req", (o.failed||[]).length === 0, (o.failed||[]).slice(0,3).join(" | ")],
  ["local no failed req", (l.failed||[]).length === 0, (l.failed||[]).slice(0,3).join(" | ")],
];
console.log("\n=== ONLINE vs LOCAL ===");
let bad2 = 0;
for (const [name, ok, detail] of checks) { console.log((ok ? "  PASS " : "  FAIL ") + name.padEnd(22), detail); if (!ok) bad2++; }
console.log(bad2 === 0 ? "ALL MATCH" : bad2 + " MISMATCH");
await browser.close();
process.exit(bad2 ? 1 : 0);
