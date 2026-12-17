// Full cold-start sweep over EVERY level that declares a spaceship.
//
// Why this exists: the per-track sweeps in evidence/100-standing-audit ran on
// the build from before the first-visit promo-video fix and before the map
// SpriteFrame assets were replaced with production bytes, and they reused one
// warm browser profile. A student opening a level for the first time gets a
// cold profile, so the cold path is the one that has to be proven.
//
// For every ship-bearing level this measures, from pixels only:
//   * no first-visit promo overlay in the DOM
//   * the requested level is the one that got built (levelid)
//   * the number of live AirShip nodes == the number the TMX declares
//   * the ship really paints pixels (hide-node A/B diff, with bbox)
//   * the Dev really paints pixels, and when the TMX puts the Dev ON the ship
//     cell, the ship node is close enough to the Dev to be its ground
//   * no local asset answered 4xx/5xx, and nothing was fetched off-site
//
// usage: node tools/sweep-ship-full.mjs --shard 0 --shards 4 [--out DIR] [--save 0]
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const SHARD = Number(arg("--shard", 0));
const SHARDS = Number(arg("--shards", 1));
const OUT = arg("--out", path.join("evidence", "132-ship-full-sweep"));
const SAVE = arg("--save", "1") !== "0";
const LIST = arg("--list", "tools/lib/ship-levels.json");
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const all = JSON.parse(fs.readFileSync(LIST, "utf8"));
const mine = all.filter((_, i) => i % SHARDS === SHARD);
const dir = path.join(OUT, "shard-" + SHARD);
fs.mkdirSync(dir, { recursive: true });
const JSONL = path.join(dir, "results.jsonl");
const done = new Set();
const RETRY_FAILED = argv.includes("--retry-failed");
if (fs.existsSync(JSONL)) {
  for (const line of fs.readFileSync(JSONL, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      // --retry-failed re-tests the levels that failed, so a level that only
      // lost a race with the spine atlas upload gets a second chance.
      if (RETRY_FAILED && !r.ok) continue;
      done.add(r.gid + ":" + r.level);
    } catch (e) {}
  }
}
log("shard", SHARD + "/" + SHARDS, "levels", mine.length, "already done", done.size);

// ---------- in-page probes ----------
const PROBE = () => {
  const cc = window.cc;
  const res = { overlay: false, levelId: null, airships: [], qiQi: [], skeletons: 0, sprites: 0, texReady: 0, nodes: 0, err: null };
  const ov = document.querySelector(".asc.videoShow");
  if (ov) { res.overlay = true; const v = ov.querySelector("video"); res.video = v ? { paused: v.paused, currentTime: v.currentTime, duration: v.duration } : null; }
  try { const d = window.bridge.getCurrentLevelData(); res.levelId = d ? d.levelid : null; } catch (e) { res.err = "level:" + e.message; }
  const sc = cc.director.getScene();
  const w = (n) => { try { const p = n.convertToWorldSpaceAR(cc.v2(0, 0)); return [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100]; } catch (e) { return null; } };
  (function walk(n) {
    res.nodes++;
    if (n.getComponent) {
      const sp = n.getComponent(cc.Sprite); if (sp && sp.spriteFrame) res.sprites++;
      const sk = n.getComponent("sp.Skeleton");
      if (sk) {
        res.skeletons++;
        try { if (sk.skeletonData && sk.skeletonData.textures && sk.skeletonData.textures.length) res.texReady++; } catch (e) {}
      }
      const as = n.getComponent("AirShip");
      if (as) {
        let anim = null; try { const c = as.getComponent("sp.Skeleton"); const cur = c && c.getCurrent(0); anim = cur ? (cur.animation && cur.animation.name) : null; } catch (e) {}
        res.airships.push({ world: w(n), anim, active: n.active, inHier: n.activeInHierarchy, op: n.opacity });
      }
      const qq = n.getComponent("QiQi");
      if (qq) res.qiQi.push({ world: w(n), active: n.active, inHier: n.activeInHierarchy, op: n.opacity });
    }
    for (const c of n.children) walk(c);
  })(sc);
  return res;
};
const SHIP_READY = () => {
  const cc = window.cc; const sc = cc.director.getScene();
  if (!sc) return false;
  let pct = 1; try { pct = cc.loader.getPercent(); } catch (e) {}
  if (pct < 1) return false;
  const ships = [];
  (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("AirShip")) ships.push(c); walk(c); } })(sc);
  if (!ships.length) return false;
  // skeletonData only means the JSON resolved; a current animation entry means
  // the spine data was actually applied, i.e. the atlas can paint.
  return ships.every(s => { const sp = s.getComponent("sp.Skeleton"); if (!sp || !sp.skeletonData) return false; try { return !!sp.getCurrent(0); } catch (e) { return false; } });
};
const SET_ACTIVE = (opts) => {
  const cc = window.cc, sc = cc.director.getScene(); let n = 0;
  (function w(node) { for (const c of node.children) { if (c.getComponent && c.getComponent(opts.comp)) { c.active = opts.on; n++; } w(c); } })(sc);
  return n;
};
const FREEZE = () => { try { cc.director.pause(); } catch (e) {} return !!cc.director._paused; };
const THAW = () => { try { cc.director.resume(); } catch (e) {} };

function diffAB(A, B, thr = 24) {
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * A.width + x) * 4;
    const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
    if (d > thr) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

// ---------- account ----------
const phone = "137" + String(Date.now()).slice(-8) + String(SHARD);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "全量飞船巡检" + SHARD, grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
log("student", phone, "userId", userId);

const gameModes = new Map();
async function gameMode(gid) {
  if (gameModes.has(gid)) return gameModes.get(gid);
  const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + gid })).json()).data;
  gameModes.set(gid, gi.gameMode);
  return gi.gameMode;
}

const browser = await launchIdeBrowser({ headless: true });
const t0 = Date.now();
let doneCount = 0, failCount = 0;

for (const job of mine) {
  const key = job.gid + ":" + job.level;
  if (done.has(key)) { doneCount++; continue; }
  const rec = { gid: job.gid, level: job.level, raw: job.raw, nShip: job.nShip, devOnShip: !!(job.dev && job.dev[0] && job.dev[0].ship), at: new Date().toISOString() };
  let ctx = null;
 try {
    const mode = await gameMode(job.gid);
    ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
    await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
    const page = await newIdePage(ctx);
    page.setDefaultTimeout(120000);
    const offsite = [], localErrs = [];
    page.on("response", (r) => {
      const u = r.url();
      if (/^http:\/\/(127\.0\.0\.1|localhost)/.test(u)) { if (r.status() >= 400) localErrs.push(r.status() + " " + u.replace(/^https?:\/\/[^/]+/, "")); }
      else if (!/^data:/.test(u)) offsite.push(r.status() + " " + u);
    });
    page.on("requestfailed", (r) => { const u = r.url(); if (!/^data:/.test(u)) offsite.push("FAIL " + u); });
    await fetch(`${IDE}/_local/level?gameId=${job.gid}&level=${job.level}&userId=${userId}`);
    await page.goto(`${IDE}/?highLevel=1&mode=${mode}&game=${job.gid}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 120000 });
    await waitForLevelRendered(page, 90000);
    // wait until the spine data of every declared ship is really applied
    let ready = false;
    for (let i = 0; i < 120; i++) { ready = await page.evaluate(SHIP_READY); if (ready) break; await page.waitForTimeout(250); }
    rec.shipReady = ready;
    await page.waitForTimeout(700);
    rec.probe = await page.evaluate(PROBE);
    const canvas = await page.$("canvas");
    if (!canvas) throw new Error("no canvas");
    await page.evaluate(FREEZE);
    await page.waitForTimeout(500);
    const A = decodePng(await canvas.screenshot());
    await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: false });
    await page.waitForTimeout(600);
    const B = decodePng(await canvas.screenshot());
    await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: true });
    await page.waitForTimeout(600);
    const C = decodePng(await canvas.screenshot());
    await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: false });
    await page.waitForTimeout(600);
    const D = decodePng(await canvas.screenshot());
    await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: true });
    await page.evaluate(THAW);
    rec.shipAB = diffAB(A, B);
    rec.devAB = diffAB(A, D);
    // A single A/B sample is not enough to call a ship invisible: the spine
    // atlas can be uploaded a frame or two after the animation entry exists,
    // and that frame really does paint zero ship pixels. Re-shoot once with
    // the ship restored and wait again before declaring INVISIBLE - this is
    // the same false negative that once made 25089112 L40 look broken.
    if (rec.shipAB.changed === 0 && job.nShip > 0) {
      rec.abRetried = true;
      await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: true });
      await page.waitForTimeout(1200);
      const A2 = decodePng(await canvas.screenshot());
      await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: false });
      await page.waitForTimeout(800);
      const B2 = decodePng(await canvas.screenshot());
      await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: true });
      const ab2 = diffAB(A2, B2);
      if (ab2.changed > 0) { rec.shipAB = ab2; rec.retryRecovered = true; }
    }
    if (rec.devAB.changed === 0) {
      rec.devRetried = true;
      await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: true });
      await page.waitForTimeout(900);
      const A3 = decodePng(await canvas.screenshot());
      await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: false });
      await page.waitForTimeout(800);
      const D3 = decodePng(await canvas.screenshot());
      await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: true });
      const ab3 = diffAB(A3, D3);
      if (ab3.changed > 0) { rec.devAB = ab3; }
    }
    rec.restoreDiff = diffAB(A, C);
    rec.offsite = offsite; rec.localErrs = localErrs;
    // Is the ship actually where the Dev stands? (the "Dev floats in the air"
    // complaint is exactly this: the Dev is placed on the ship's cell.)
    if (rec.devOnShip && rec.probe.airships.length && rec.probe.qiQi.length) {
      const s = rec.probe.airships[0].world, d = rec.probe.qiQi[0].world;
      rec.shipDevDist = (s && d) ? Math.round(Math.hypot(s[0] - d[0], s[1] - d[1]) * 100) / 100 : null;
    }
    rec.issues = [];
    if (rec.probe.overlay) rec.issues.push("promo overlay present");
    if (rec.probe.levelId !== job.level) rec.issues.push("levelid " + rec.probe.levelId + " != " + job.level);
    if (rec.probe.airships.length !== job.nShip) rec.issues.push("live ships " + rec.probe.airships.length + " != declared " + job.nShip);
    if (rec.shipAB.changed === 0) rec.issues.push("declared ship paints 0 pixels (INVISIBLE)");
    if (rec.devAB.changed === 0) rec.issues.push("Dev paints 0 pixels");
    if (rec.devOnShip && rec.shipDevDist !== null && rec.shipDevDist > 60) rec.issues.push("Dev on ship cell but ship node is " + rec.shipDevDist + " away");
    if (localErrs.length) rec.issues.push("local asset errors: " + localErrs.length);
    if (offsite.length) rec.issues.push("offsite requests: " + offsite.length);
    rec.ok = rec.issues.length === 0;
    if (SAVE) fs.writeFileSync(path.join(dir, `${job.gid}-L${String(job.level).padStart(3, "0")}.png`), await canvas.screenshot());
  } catch (e) {
    rec.error = String(e && e.message || e).slice(0, 300);
    rec.ok = false; rec.issues = ["error: " + rec.error];
  }
  try { if (ctx) await ctx.close(); } catch (e) {}
  fs.appendFileSync(JSONL, JSON.stringify(rec) + "\n");
  if (rec.ok) doneCount++; else failCount++;
  const el = ((Date.now() - t0) / 1000).toFixed(0);
  log(key, rec.ok ? "OK" : "FAIL", "px=" + (rec.shipAB && rec.shipAB.changed), "dev=" + (rec.devAB && rec.devAB.changed),
    "live=" + (rec.probe && rec.probe.airships.length), "exp=" + job.nShip, "d=" + rec.shipDevDist,
    rec.issues && rec.issues.length ? "| " + rec.issues.join("; ") : "", "[" + doneCount + "/" + mine.length + " " + el + "s]");
}
await browser.close();
log("SHARD DONE", SHARD, "ok", doneCount, "fail", failCount, "of", mine.length);
