// Batch cold-start audit across the whole catalogue.
//
// One NEW browser context per level => empty localStorage + empty HTTP cache,
// i.e. exactly what a student sees on their first visit to that level. Each
// level is measured from pixels: promo overlay, terrain drawn, spaceship
// drawn (freeze + hide-node A/B), Dev drawn, and zero off-site requests.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";

const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "130-cold-batch");
fs.mkdirSync(OUT, { recursive: true });
const SUMMARY = path.join(OUT, "summary.json");
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const catalog = JSON.parse(fs.readFileSync("app/data/catalog.json", "utf8"));
const tracks = catalog.tracks.map(t => ({ gameId: String(t.gameId || t.id), levels: (t.levels && t.levels.length) || t.levelCount || 0, name: t.name || t.title || "" }))
  .filter(t => t.levels > 0);
const PER_TRACK = Number(process.env.PER_TRACK || 2);
const JOBS = [];
for (const t of tracks) {
  const picks = new Set([1, t.levels]);
  if (PER_TRACK >= 3) picks.add(Math.ceil(t.levels / 2));
  if (PER_TRACK >= 5) { picks.add(Math.ceil(t.levels / 4)); picks.add(Math.ceil((3 * t.levels) / 4)); }
  for (const l of [...picks].sort((a, b) => a - b)) JOBS.push({ gameId: t.gameId, level: l });
}
const only = process.argv[2] ? process.argv[2].split(",") : null;
const TARGET = only ? JOBS.filter(j => only.includes(j.gameId + ":" + j.level)) : JOBS;
log("tracks", tracks.length, "| jobs", TARGET.length);

// one student account reused for the whole batch
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "cold1234", name: "冷启动批量审计", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
log("student", phone, "userId", userId);

const PROBE = () => {
  const cc = window.cc, res = { overlay: false, video: null, airships: 0, qiQi: 0, sprites: 0, skeletons: 0, levelId: null, err: null };
  try {
    const ov = document.querySelector(".asc.videoShow");
    if (ov) { res.overlay = true; const v = ov.querySelector("video"); if (v) res.video = { paused: v.paused, currentTime: v.currentTime, duration: v.duration }; }
  } catch (e) {}
  try { const d = window.bridge.getCurrentLevelData(); res.levelId = d ? d.levelid : null; } catch (e) { res.err = "level:" + e.message; }
  try {
    const sc = cc.director.getScene();
    (function w(n) {
      if (n.getComponent) {
        if (n.getComponent("AirShip")) res.airships++;
        if (n.getComponent("QiQi")) res.qiQi++;
        const s = n.getComponent(cc.Sprite); if (s && s.spriteFrame) res.sprites++;
        if (n.getComponent("sp.Skeleton")) res.skeletons++;
      }
      for (const c of n.children) w(c);
    })(sc);
  } catch (e) { res.err = (res.err || "") + "scene:" + e.message; }
  return res;
};
const SET_ACTIVE = (opts) => {
  const cc = window.cc, sc = cc.director.getScene(); let n = 0;
  (function w(node) { for (const c of node.children) { if (c.getComponent && c.getComponent(opts.comp)) { c.active = opts.on; n++; } w(c); } })(sc);
  return n;
};
const FREEZE = () => { try { cc.director.pause(); } catch (e) {} return !!cc.director._paused; };
const THAW = () => { try { cc.director.resume(); } catch (e) {} };

function census(img) {
  let tan = 0, blue = 0, cyan = 0;
  for (let i = 0; i < img.width * img.height; i++) {
    const j = i * 4, r = img.data[j], g = img.data[j + 1], b = img.data[j + 2];
    if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) tan++;
    if (b > 110 && b > r + 25 && g > r) blue++;
    if (b > 150 && g > 170 && r < 160) cyan++;
  }
  return { tan, blue, cyan };
}
function diffAB(A, B, thr = 24) {
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * A.width + x) * 4;
    const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i+1] - B.data[i+1]) + Math.abs(A.data[i+2] - B.data[i+2]);
    if (d > thr) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

const summary = fs.existsSync(SUMMARY) ? JSON.parse(fs.readFileSync(SUMMARY, "utf8")) : { startedAt: new Date().toISOString(), results: [] };
const done = new Set(summary.results.map(r => r.gameId + ":" + r.level));
const browser = await launchIdeBrowser({ headless: true });

for (const job of TARGET) {
  const key = job.gameId + ":" + job.level;
  if (done.has(key)) { log("skip", key); continue; }
  const rec = { gameId: job.gameId, level: job.level, at: new Date().toISOString() };
  let ctx = null;
  try {
    const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + job.gameId })).json()).data;
    ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
    await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
    const page = await newIdePage(ctx);
    page.setDefaultTimeout(120000);
    const off = [];
    page.on("response", (r) => { const u = r.url(); if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(u) && !/^data:/.test(u)) off.push(r.status() + " " + u); });
    page.on("requestfailed", (r) => off.push("FAIL " + r.url()));
    await fetch(`${IDE}/_local/level?gameId=${job.gameId}&level=${job.level}&userId=${userId}`);
    await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${job.gameId}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await waitForLevelRendered(page, 80000);
    await page.waitForTimeout(11000);
    rec.probe = await page.evaluate(PROBE);
    const canvas = await page.$("canvas");
    if (!canvas) throw new Error("no canvas");
    const shot = await canvas.screenshot();
    fs.writeFileSync(path.join(OUT, `${job.gameId}-L${job.level}.png`), shot);
    const A = decodePng(shot);
    rec.census = census(A);
    await page.evaluate(FREEZE);
    await page.waitForTimeout(800);
    await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: false });
    await page.waitForTimeout(800);
    const B = decodePng(await canvas.screenshot());
    await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: true });
    await page.waitForTimeout(600);
    rec.shipAB = diffAB(A, B);
    await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: false });
    await page.waitForTimeout(800);
    const D = decodePng(await canvas.screenshot());
    await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: true });
    await page.evaluate(THAW);
    rec.devAB = diffAB(A, D);
    rec.offsite = off;
    // Theme-agnostic pass criteria.
    //   * no promo-video overlay in the DOM
    //   * the requested level is actually the one that got built
    //   * the spaceship and the Dev are really painted (hide-node A/B pixels)
    //   * nothing was fetched from off-site
    // The "tan terrain pixel" counter that used to gate this is theme-specific
    // (the 2026 final levels are space-themed and have no tan tiles at all),
    // so it is reported but NOT used to decide pass/fail.
    rec.ok = !rec.probe.overlay
      && rec.probe.levelId === job.level
      && rec.shipAB.changed > 80
      && rec.devAB.changed > 50
      && off.length === 0;
  } catch (e) {
    rec.error = String(e && e.message || e).slice(0, 300);
    rec.ok = false;
  }
  try { if (ctx) await ctx.close(); } catch (e) {}
  summary.results.push(rec);
  fs.writeFileSync(SUMMARY, JSON.stringify(summary, null, 1));
  log(key, rec.ok ? "OK" : "FAIL", JSON.stringify({ ov: rec.probe && rec.probe.overlay, tan: rec.census && rec.census.tan, ship: rec.shipAB && rec.shipAB.changed, dev: rec.devAB && rec.devAB.changed, lvl: rec.probe && rec.probe.levelId, off: rec.offsite && rec.offsite.length, err: rec.error || "" }));
}
await browser.close();
const pass = summary.results.filter(r => r.ok).length;
log("DONE", pass + "/" + summary.results.length, "passed");
