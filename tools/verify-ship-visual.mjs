// Visual proof for a single level: render it, locate the spaceship and the Dev by
// A/B hiding them, and save the cropped regions so a human can SEE that the ship
// paints and that the Dev stands on terrain.
//
// Measurement pitfall (hit for real on 26116611 L07): a paused Cocos director can
// stop re-rendering the canvas, so hiding a node produces a byte-identical frame
// and the A/B diff reports ZERO changed pixels - which looks exactly like "the
// ship is invisible". The measurement therefore refuses a zero-pixel result
// unless it can prove the frame really re-rendered: it re-shoots, compares two
// consecutive frames after the toggle, and retries with the director resumed.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import { encodePng, crop, scale } from "./lib/pngw.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = process.argv[2] || "26117711";
const LEVELS = (process.argv[3] || "112").split(",").map(Number);
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "122-visual-proof", `${GAME}`);
fs.mkdirSync(OUT, { recursive: true });

const diff = (a, b, thr = 24) => {
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 4;
    const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (d > thr) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
};
function flatness(img, box) {
  const cnt = new Map(); let n = 0;
  for (let y = box.y; y < box.y + box.h; y++) for (let x = box.x; x < box.x + box.w; x++) {
    if (x < 0 || y < 0 || x >= img.width || y >= img.height) continue;
    const i = (y * img.width + x) * 4;
    const k = `${img.data[i] >> 3},${img.data[i + 1] >> 3},${img.data[i + 2] >> 3}`;
    cnt.set(k, (cnt.get(k) || 0) + 1); n++;
  }
  let top = 0; for (const v of cnt.values()) if (v > top) top = v;
  return +(1 - top / Math.max(1, n)).toFixed(4);
}
function coverage(img) {
  const cnt = new Map();
  for (let i = 0; i < img.width * img.height; i++) { const j = i * 4;
    const k = (img.data[j] >> 3) + "," + (img.data[j + 1] >> 3) + "," + (img.data[j + 2] >> 3);
    cnt.set(k, (cnt.get(k) || 0) + 1); }
  let top = 0; for (const v of cnt.values()) if (v > top) top = v;
  return +(1 - top / (img.width * img.height)).toFixed(4);
}
async function settle(page, canvas, tries = 25) {
  await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  for (let i = 0; i < tries; i++) {
    const a = await canvas.screenshot();
    await page.waitForTimeout(260);
    const b = await canvas.screenshot();
    const img = decodePng(a);
    const still = diff(img, decodePng(b)).changed < img.width * img.height * 0.002;
    const painted = coverage(img) >= 0.05;
    if (still && painted) return { shot: a, stable: true, tries: i + 1 };
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    await page.waitForTimeout(240);
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  }
  return { shot: await canvas.screenshot(), stable: false, tries };
}

// The IDE paints its level view into a Cocos canvas. The DOM text appears long
// before the map is drawn, and the level intro (starfield + planet) is a STABLE
// frame - so "the frame stopped changing" is not enough to prove the level
// loaded. Wait until the map container really holds drawn sprites.
async function waitForMapDrawn(page, timeout = 60000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const ok = await page.evaluate(() => {
      const m = window._map;
      if (!m || !m.node) return false;
      if (!m.node.children || m.node.children.length === 0) return false;
      let sprites = 0, ships = 0;
      (function walk(n) {
        for (const c of n.children) {
          const sp = c.getComponent && c.getComponent(cc.Sprite);
          if (sp && sp.spriteFrame) sprites++;
          if (c.getComponent && c.getComponent("AirShip")) ships++;
          walk(c);
        }
      })(m.node);
      return sprites > 0;
    });
    if (ok) return true;
    await page.waitForTimeout(250);
  }
  return false;
}
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "137" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "取证", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);

const setActive = (comp, v) => page.evaluate(([c, val]) => {
  const m = window._map; (function walk(n) { for (const k of n.children) { if (k.getComponent && k.getComponent(c)) k.active = val; walk(k); } })(m);
}, [comp, v]);

// Hide one component class and measure exactly which pixels disappeared.
// `baseline` is the "everything visible" frame; it is re-taken whenever the
// engine refused to re-render, so the diff always compares two live frames.
async function measureHidden(comp, baseline) {
  let base = baseline;
  for (let attempt = 0; attempt < 6; attempt++) {
    await setActive(comp, false);
    await page.waitForTimeout(650);
    const s1 = decodePng(await canvasShot());
    await page.waitForTimeout(320);
    const s2 = decodePng(await canvasShot());
    const d1 = diff(base, s1);
    const d2 = diff(s1, s2);
    // the canvas must have re-rendered after the toggle
    const reRendered = d1.changed > 0;
    // and it must have settled again afterwards (otherwise the whole frame drifts)
    const settled = d2.changed < base.width * base.height * 0.01;
    if (reRendered && settled) {
      await setActive(comp, true);
      await page.waitForTimeout(650);
      const back = decodePng(await canvasShot());
      const dBack = diff(base, back);
      // the restored frame must match the baseline again (only the hidden class differs)
      if (dBack.changed < base.width * base.height * 0.01) {
        return { diff: d1, base, ok: true, attempts: attempt + 1 };
      }
    }
    // no re-render / not settled: unfreeze, re-baseline and try again
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    await page.waitForTimeout(400);
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
    const st = await settle(page, canvas);
    base = decodePng(st.shot);
    await setActive(comp, true);
    await page.waitForTimeout(400);
  }
  return { diff: { changed: 0, bbox: null }, base, ok: false, attempts: 6 };
}
let canvas = null;
async function canvasShot() { return await canvas.screenshot(); }

const report = [];
for (const lv of LEVELS) {
  await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${lv}&userId=${userId}`);
  await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
  const ok = await waitForLevelRendered(page, 90000);
  const mapDrawn = await waitForMapDrawn(page, 60000);
  for (let i = 0; i < 160; i++) {
    const ready = await page.evaluate(() => {
      const m = window._map; if (!m) return false;
      let pct = 1; try { pct = cc.loader.getPercent(); } catch (e) {}
      if (pct < 1) return false;
      const ships = []; (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("AirShip")) ships.push(c); walk(c); } })(m);
      return ships.every((s) => { const sp = s.getComponent("sp.Skeleton"); if (!sp || !sp.skeletonData) return false; try { return !!sp.getCurrent(0); } catch (e) { return false; } });
    });
    if (ready) break; await page.waitForTimeout(250);
  }
  canvas = await page.$("canvas");
  const st = await settle(page, canvas);
  const withAll = st.shot;
  const A = decodePng(withAll);

  const shipM = await measureHidden("AirShip", A);
  const devM = await measureHidden("QiQi", shipM.base);
  const baseImg = devM.base;

  const tag = `L${String(lv).padStart(3, "0")}`;
  fs.writeFileSync(path.join(OUT, `${tag}-full.png`), withAll);
  const row = { gameId: GAME, level: lv, rendered: ok, mapDrawn, stable: st.stable, settleTries: st.tries, canvas: { w: A.width, h: A.height }, coverage: coverage(A) };
  const sd = shipM.diff, dd = devM.diff;
  if (sd.bbox && sd.bbox.w < A.width * 0.95) {
    const pad = 18;
    const box = { x: Math.max(0, sd.bbox.x - pad), y: Math.max(0, sd.bbox.y - pad), w: sd.bbox.w + pad * 2, h: sd.bbox.h + pad * 2 };
    const c = crop(baseImg.data, baseImg.width, baseImg.height, box);
    const s = scale(c.data, c.width, c.height, 4);
    fs.writeFileSync(path.join(OUT, `${tag}-ship.png`), encodePng(s.data, s.width, s.height));
    row.ship = { pixels: sd.changed, bbox: sd.bbox, crop: box, scaled: 4, attempts: shipM.attempts };
  } else row.ship = { pixels: sd.changed, bbox: sd.bbox, note: "no measurable ship region" };
  if (dd.bbox && dd.bbox.w < A.width * 0.95) {
    const pad = 26;
    const box = { x: Math.max(0, dd.bbox.x - pad), y: Math.max(0, dd.bbox.y - pad), w: dd.bbox.w + pad * 2, h: dd.bbox.h + pad * 2 };
    const c = crop(baseImg.data, baseImg.width, baseImg.height, box);
    const s = scale(c.data, c.width, c.height, 4);
    fs.writeFileSync(path.join(OUT, `${tag}-dev.png`), encodePng(s.data, s.width, s.height));
    const under = { x: dd.bbox.x, y: dd.bbox.y + dd.bbox.h, w: dd.bbox.w, h: 20 };
    row.dev = { pixels: dd.changed, bbox: dd.bbox, underFlatness: flatness(baseImg, under), under, attempts: devM.attempts };
  } else row.dev = { pixels: dd.changed, bbox: dd.bbox, note: "no measurable dev region" };
  report.push(row);
  console.log(JSON.stringify(row));
}
await browser.close();
fs.writeFileSync(path.join(OUT, "visual-proof.json"), JSON.stringify({ gameId: GAME, generatedAt: new Date().toISOString(), levels: report }, null, 1));
console.log("saved to", OUT);




