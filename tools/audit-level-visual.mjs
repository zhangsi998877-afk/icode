// Cold-start visual audit for ONE level of the local replica.
//
// Why cold: a student's very first visit is a fresh browser profile. That is
// the only state where the upstream bundle shows the first-visit contest promo
// video, and that overlay hides the whole level. So every level is audited in a
// brand-new browser context (empty localStorage, empty HTTP cache).
//
// What is measured (all from pixels, not from DOM text):
//   * promo overlay gone?            -> .asc.videoShow must not exist
//   * level actually drawn?          -> terrain pixel census (tan / void)
//   * spaceship (AirShip) drawn?     -> hide-node A/B pixel diff, bbox + zoom
//   * Dev (QiQi) drawn?              -> hide-node A/B pixel diff, bbox + zoom
//   * Dev standing on ground?        -> pixel census right below the Dev's feet
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import { encodePng, crop, scale } from "./lib/pngw.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = process.argv[2] || "26117711";
const LEVEL = Number(process.argv[3] || 112);
const TAG = process.argv[4] || "cold";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "129-cold-audit", GAME + "-L" + LEVEL);
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- in-page scene probe ----------
const PROBE = () => {
  const cc = window.cc;
  const res = { inGame: !!window._inGame, hasMap: !!window._map, overlay: null, canvas: null, airships: [], qiQi: [], skeletonCount: 0, spriteCount: 0, nodeTotal: 0 };
  const ov = document.querySelector(".asc.videoShow");
  if (ov) {
    const v = ov.querySelector("video");
    res.overlay = { present: true, z: getComputedStyle(ov).zIndex, w: ov.offsetWidth, h: ov.offsetHeight,
      video: v ? { paused: v.paused, currentTime: v.currentTime, duration: v.duration, readyState: v.readyState } : null };
  } else res.overlay = { present: false };
  const sc = cc.director.getScene();
  const w = (n) => { const p = n.convertToWorldSpaceAR(cc.v2(0, 0)); return [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100]; };
  const walk = (n) => {
    res.nodeTotal++;
    const sp = n.getComponent && n.getComponent(cc.Sprite);
    if (sp && sp.spriteFrame) res.spriteCount++;
    const sk = n.getComponent && n.getComponent("sp.Skeleton");
    if (sk) {
      res.skeletonCount++;
      let anim = null; try { const cur = sk.getCurrent(0); anim = cur ? (cur.animation && cur.animation.name) : null; } catch (e) { anim = "ERR"; }
      const info = { path: n.name, world: w(n), anim, skel: sk.skeletonData ? sk.skeletonData.name : null,
        tex: sk.skeletonData && sk.skeletonData.textures ? sk.skeletonData.textures.length : -1,
        texReady: sk.skeletonData && sk.skeletonData.textures ? sk.skeletonData.textures.map(t => !!(t && t._nativeUrl || t)).filter(Boolean).length : -1,
        active: n.active, inHier: n.activeInHierarchy, op: n.opacity };
      const as = n.getComponent && n.getComponent("AirShip");
      if (as) res.airships.push(info);
    }
    const qq = n.getComponent && n.getComponent("QiQi");
    if (qq) res.qiQi.push({ path: n.name, world: w(n), active: n.active, inHier: n.activeInHierarchy, op: n.opacity });
    for (const c of n.children) walk(c);
  };
  if (sc) walk(sc);
  res.canvas = cc.game.canvas ? { w: cc.game.canvas.width, h: cc.game.canvas.height } : null;
  return res;
};

// hide / show a node set, matched by component name.
// Playwright's evaluate() forwards exactly one argument, so the options travel
// as a single {comp, on} object.
const SET_ACTIVE = (opts) => {
  const cc = window.cc, sc = cc.director.getScene(); let n = 0;
  (function w(node) {
    for (const c of node.children) {
      if (c.getComponent && c.getComponent(opts.comp)) { c.active = opts.on; n++; }
      w(c);
    }
  })(sc);
  return n;
};

// Freeze the game loop so the A/B pixel diff is not polluted by the animated
// Spine sprites (energy capsules, thrusters, twinkling stars) that keep
// changing between two screenshots. Cocos 2.x keeps drawing the scene while
// the director is paused, so toggling a node is still reflected on the canvas.
const FREEZE = () => { try { cc.director.pause(); } catch (e) {} return !!cc.director._paused; };
const THAW = () => { try { cc.director.resume(); } catch (e) {} };

// ---------- pixel helpers ----------
function census(img) {
  let tan = 0, voidPx = 0, blue = 0, cyan = 0, dark = 0;
  for (let i = 0; i < img.width * img.height; i++) {
    const j = i * 4, r = img.data[j], g = img.data[j + 1], b = img.data[j + 2];
    if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) tan++;
    if (r < 40 && g < 45 && b < 70) voidPx++;
    if (r < 60 && g < 60 && b < 80) dark++;
    if (b > 110 && b > r + 25 && g > r) blue++;
    if (b > 150 && g > 170 && r < 160) cyan++;
  }
  return { tan, voidPx, dark, blue, cyan, total: img.width * img.height };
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
function zoom(img, bbox, file) {
  if (!bbox) return;
  const pad = 24;
  const x = Math.max(0, bbox.x - pad), y = Math.max(0, bbox.y - pad);
  const w = Math.min(img.width - x, bbox.w + pad * 2), h = Math.min(img.height - y, bbox.h + pad * 2);
  const c = crop(img.data, img.width, img.height, { x, y, w, h });
  const s = scale(c.data, c.width, c.height, Math.max(2, Math.min(6, Math.floor(320 / Math.max(w, h)))));
  fs.writeFileSync(file, encodePng(s.data, s.width, s.height));
}

// ---------- run ----------
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "cold1234", name: "冷启动审计", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
// COLD profile: new context => empty localStorage, empty HTTP cache
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(150000);
const net = [];
page.on("response", (r) => { const u = r.url(); if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(u) && !/^data:/.test(u)) net.push(r.status() + " " + u); });
page.on("requestfailed", (r) => net.push("FAIL " + r.url()));

await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
const t0 = Date.now();
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 150000 });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(14000);
log("loaded in", ((Date.now() - t0) / 1000).toFixed(1), "s");

const probe = await page.evaluate(PROBE);
fs.writeFileSync(path.join(OUT, TAG + "-probe.json"), JSON.stringify(probe, null, 1));
log("overlay:", JSON.stringify(probe.overlay));
log("airships:", probe.airships.length, "qiQi:", probe.qiQi.length, "skeletons:", probe.skeletonCount, "sprites:", probe.spriteCount);

// Freeze the animation so the pixel diff isolates the node we toggle.
const frozen = await page.evaluate(FREEZE);
await page.waitForTimeout(900);
log("director paused:", frozen);

const canvas = await page.$("canvas");
const shotA = await canvas.screenshot();
fs.writeFileSync(path.join(OUT, TAG + "-full.png"), shotA);
const A = decodePng(shotA);
const cenA = census(A);
log("census A:", JSON.stringify(cenA));

// --- A/B: spaceship ---
await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: false });
await page.waitForTimeout(1100);
const shotB = await canvas.screenshot();
fs.writeFileSync(path.join(OUT, TAG + "-noship.png"), shotB);
await page.evaluate(SET_ACTIVE, { comp: "AirShip", on: true });       // RESTORE (the old tool forgot this)
await page.waitForTimeout(1100);
const shotC = await canvas.screenshot();
await page.evaluate(THAW);
fs.writeFileSync(path.join(OUT, TAG + "-full-restored.png"), shotC);
const B = decodePng(shotB);
const shipAB = diffAB(A, B);
log("ship A/B changed:", shipAB.changed, "bbox:", JSON.stringify(shipAB.bbox));

// --- A/B: Dev ---
await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: false });
await page.waitForTimeout(1100);
const shotD = await canvas.screenshot();
fs.writeFileSync(path.join(OUT, TAG + "-nodev.png"), shotD);
await page.evaluate(SET_ACTIVE, { comp: "QiQi", on: true });
await page.waitForTimeout(800);
await page.evaluate(THAW);
await page.waitForTimeout(400);
const D = decodePng(shotD);
const devAB = diffAB(A, D);
log("dev A/B changed:", devAB.changed, "bbox:", JSON.stringify(devAB.bbox));

// --- restore fidelity: C vs A (ship back on) ---
const restoreDiff = diffAB(A, decodePng(shotC));
log("restore check A vs C changed:", restoreDiff.changed, "(must be small: spine animation only)");

// --- ground check: pixels right under the Dev ---
let ground = null;
if (devAB.bbox) {
  const b = devAB.bbox;
  const y0 = b.y + b.h, band = [];
  for (let y = y0; y < Math.min(A.height, y0 + 26); y++) for (let x = b.x; x < Math.min(A.width, b.x + b.w); x++) {
    const i = (y * A.width + x) * 4;
    band.push([A.data[i], A.data[i + 1], A.data[i + 2]]);
  }
  const terr = band.filter(([r, g, b]) => (r > 150 && g > 100 && b < 210) || (r > 90 && g > 60 && b < 120 && r > g)).length;
  const holes = band.filter(([r, g, b]) => r < 40 && g < 45 && b < 70).length;
  ground = { bandPx: band.length, terrainPx: terr, voidPx: holes, terrainPct: +(terr / Math.max(1, band.length)).toFixed(3) };
  log("ground under Dev:", JSON.stringify(ground));
}

// visualise where each toggle actually changed pixels
function diffPng(Ai, Bi, file) {
  const w = Math.min(Ai.width, Bi.width), h = Math.min(Ai.height, Bi.height);
  const buf = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * Ai.width + x) * 4, o = (y * w + x) * 4;
    const d = Math.abs(Ai.data[i] - Bi.data[i]) + Math.abs(Ai.data[i+1] - Bi.data[i+1]) + Math.abs(Ai.data[i+2] - Bi.data[i+2]);
    const on = d > 24;
    buf[o] = on ? 255 : Ai.data[i]; buf[o+1] = on ? 0 : Ai.data[i+1]; buf[o+2] = on ? 0 : Ai.data[i+2]; buf[o+3] = 255;
  }
  fs.writeFileSync(file, encodePng(buf, w, h));
}
diffPng(A, B, path.join(OUT, TAG + "-diff-ship.png"));
diffPng(A, D, path.join(OUT, TAG + "-diff-dev.png"));
zoom(A, shipAB.bbox, path.join(OUT, TAG + "-ship-zoom.png"));
zoom(A, devAB.bbox, path.join(OUT, TAG + "-dev-zoom.png"));
if (shipAB.bbox) {
  const c = crop(A.data, A.width, A.height, { x: Math.max(0, shipAB.bbox.x - 40), y: Math.max(0, shipAB.bbox.y - 40), w: Math.min(A.width, shipAB.bbox.w + 80), h: Math.min(A.height, shipAB.bbox.h + 80) });
  fs.writeFileSync(path.join(OUT, TAG + "-ship-region.png"), encodePng(c.data, c.width, c.height));
}
fs.writeFileSync(path.join(OUT, TAG + "-net.txt"), net.join("\n"));

const verdict = {
  gameId: GAME, level: LEVEL, tag: TAG,
  overlayPresent: !!(probe.overlay && probe.overlay.present),
  levelDrawn: cenA.tan > 3000,
  tan: cenA.tan,
  airshipNodes: probe.airships.length,
  shipDrawn: shipAB.changed > 200,
  shipChangedPx: shipAB.changed,
  shipBbox: shipAB.bbox,
  devDrawn: devAB.changed > 100,
  devChangedPx: devAB.changed,
  devBbox: devAB.bbox,
  ground,
  restoreDiffPx: restoreDiff.changed,
  offsiteRequests: net.length,
};
fs.writeFileSync(path.join(OUT, TAG + "-verdict.json"), JSON.stringify(verdict, null, 1));
log("VERDICT", JSON.stringify(verdict));
await browser.close();
