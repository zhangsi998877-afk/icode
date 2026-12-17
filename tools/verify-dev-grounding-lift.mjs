// Sensitivity control for the pixel-level "is the Dev floating?" verifier.
//
// The measurement (verify-dev-grounding.mjs) hides the Dev, hides the whole
// map and measures the distance from the Dev's feet to the first painted map
// pixel. That distance is 1px on a healthy level. To prove the measurement is
// not simply reporting "1" for every frame, this tool creates a REAL floating
// Dev inside the real renderer: every terrain node of the map container is
// pushed down, so the ground slides out from under the Dev exactly like a
// broken level would, while the Dev itself stays where the player sees it.
// The verifier must then report a large gap.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import { encodePng } from "./lib/crop-png.mjs";
import fs from "node:fs"; import path from "node:path";

const BASE = process.env.PORTAL_BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE_BASE || "http://127.0.0.1:8081";
const MOVE = Number(process.env.GROUND_LIFT || 50);   // world units the terrain slides
const OUT = path.join("evidence", "105-grounding-lift");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function pxDiff(a, b, thr = 24) {
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 4;
    const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (d > thr) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

function supportGap(noDev, noMap, box, fromY, maxScan = 140) {
  const { x, w } = box;
  const limit = Math.min(fromY + maxScan, noMap.height);
  for (let y = fromY; y < limit; y++) {
    let hits = 0;
    for (let i = Math.max(0, x); i < Math.min(noMap.width, x + w); i++) {
      const k = (y * noMap.width + i) * 4;
      const d = Math.abs(noDev.data[k] - noMap.data[k]) + Math.abs(noDev.data[k + 1] - noMap.data[k + 1]) + Math.abs(noDev.data[k + 2] - noMap.data[k + 2]);
      if (d > 24) { hits++; if (hits >= 3) break; }
    }
    if (hits >= 3) return { gap: y - fromY + 1, reason: "found" };
  }
  if (limit >= noMap.height) return { gap: null, reason: "edge" };
  return { gap: null, reason: "none" };
}

async function settle(page, canvas, tries = 25) {
  await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  for (let i = 0; i < tries; i++) {
    const a = decodePng(await canvas.screenshot());
    await page.waitForTimeout(260);
    const b = decodePng(await canvas.screenshot());
    if (pxDiff(a, b).changed < a.width * a.height * 0.002) return true;
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    await page.waitForTimeout(240);
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  }
  return false;
}

const TRACKS = (process.argv[2] || "26117701,26117702,26117711,26117712,26117721,26117722").split(",");
const LEVELS = (process.env.GROUND_LIFT_LEVELS || "1,13,25,37,49,61,73,85,97,109,120").split(",").map(Number);

const phone = "134" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "lift", grade: 4, language: "python" }),
});
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(120000);

// move every terrain node of the map container, leaving the Dev alone
const moveTerrain = (dx) => page.evaluate((MOVE) => {
  const m = window._map;
  let devNode = null;
  (function walk(n) { for (const c of n.children) { if (!devNode && c.getComponent && c.getComponent("QiQi")) devNode = c; walk(c); } })(m);
  if (!devNode) return { ok: false, why: "no dev" };
  const container = devNode.parent;
  const moved = [];
  for (const c of container.children) {
    if (c === devNode) continue;
    let contains = false;
    (function w(n) { if (n === devNode) contains = true; for (const k of n.children) w(k); })(c);
    if (contains) continue;
    c.__lift = true;
    c.setPosition(c.position.x, c.position.y + MOVE);
    moved.push(c.name);
  }
  return { ok: true, moved, devParent: container.name };
}, dx);

const hideMoved = () => page.evaluate(() => {
  const m = window._map;
  (function walk(n) { for (const c of n.children) { if (c.__lift) c.active = false; walk(c); } })(m);
});

const results = [];
for (const game of TRACKS) {
  const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + game,
  })).json()).data;
  const load = async (level) => {
    await fetch(`${IDE}/_local/level?gameId=${game}&level=${level}&userId=${userId}`);
    await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${game}&channel=2026_global`, { waitUntil: "domcontentloaded" });
    await waitForLevelRendered(page, 90000);
    for (let i = 0; i < 160; i++) {
      const busy = await page.evaluate(() => { try { return cc.loader.getPercent() < 1; } catch (e) { return false; } });
      if (!busy) break;
      await page.waitForTimeout(250);
    }
    const canvas = await page.$("canvas");
    await settle(page, canvas);
    return canvas;
  };
  for (const level of LEVELS) {
    const rec = { gameId: game, level, move: MOVE };
    try {
      // ---- baseline ------------------------------------------------------
      let canvas = await load(level);
      const s1 = decodePng(await canvas.screenshot());
      await page.evaluate(() => {
        const m = window._map;
        (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = false; walk(c); } })(m);
      });
      await page.waitForTimeout(260);
      const s2 = decodePng(await canvas.screenshot());
      await page.evaluate(() => {
        const m = window._map;
        const comp = (m._components || []).find((c) => c.tiledMap);
        if (comp) comp.node.active = false;
      });
      await page.waitForTimeout(260);
      const s3 = decodePng(await canvas.screenshot());
      const dev = pxDiff(s1, s2);
      rec.devPixels = dev.changed;
      rec.devBox = dev.bbox;
      if (!dev.bbox) throw new Error("Dev paints no pixels");
      const base = supportGap(s2, s3, dev.bbox, dev.bbox.y + dev.bbox.h);
      rec.baseGap = base.gap; rec.baseReason = base.reason;

      // ---- floating control ---------------------------------------------
      for (const sign of [1, -1]) {
        canvas = await load(level);
        const mv = await page.evaluate((S) => {
          const m = window._map;
          let devNode = null;
          (function walk(n) { for (const c of n.children) { if (!devNode && c.getComponent && c.getComponent("QiQi")) devNode = c; walk(c); } })(m);
          if (!devNode) return { ok: false };
          const container = devNode.parent;
          const moved = [];
          for (const c of container.children) {
            if (c === devNode) continue;
            let contains = false;
            (function w(n) { if (n === devNode) contains = true; for (const k of n.children) w(k); })(c);
            if (contains) continue;
            c.__lift = true;
            c.setPosition(c.position.x, c.position.y + S);
            moved.push(c.name);
          }
          return { ok: true, moved, devParent: container.name };
        }, sign * MOVE);
        if (!mv.ok) throw new Error("no dev node");
        await page.waitForTimeout(400);
        const l1 = decodePng(await canvas.screenshot());
        {
          const b = dev.bbox;
          const W = 170, H = 130, S = 3;
          const ox = Math.max(0, b.x - 50), oy = Math.max(0, b.y + b.h - 70);
          const out = Buffer.alloc(W * S * H * S * 4, 0);
          for (let j = 0; j < H * S; j++) for (let i = 0; i < W * S; i++) {
            const sx = Math.min(l1.width - 1, ox + Math.floor(i / S));
            const sy = Math.min(l1.height - 1, oy + Math.floor(j / S));
            l1.data.copy(out, (j * W * S + i) * 4, (sy * l1.width + sx) * 4, (sy * l1.width + sx) * 4 + 4);
          }
          fs.writeFileSync(path.join(OUT, `lift-${game}-L${level}-sign${sign}.png`), encodePng(W * S, H * S, out));
        }
        await hideMoved();
        await page.waitForTimeout(260);
        const l2 = decodePng(await canvas.screenshot());
        const fl = supportGap(l1, l2, dev.bbox, dev.bbox.y + dev.bbox.h);
        const grew = fl.gap === null ? fl.reason !== "edge" : fl.gap > (rec.baseGap ?? 0) + 15;
        rec.movedNodes = mv.moved;
        rec.sign = sign;
        rec.liftGap = fl.gap; rec.liftReason = fl.reason;
        if (grew) { rec.detected = true; rec.ok = true; rec.issues = []; break; }
        rec.detected = false; rec.ok = false;
        rec.issues = [`lift control not detected: base=${rec.baseGap} lift=${fl.gap} (${fl.reason}) sign=${sign}`];
      }
    } catch (e) {
      rec.ok = false; rec.error = e.message; rec.issues = [`error: ${e.message}`];
    }
    results.push(rec);
    log(`${game} L${String(level).padStart(3)} base=${rec.baseGap} lift=${rec.liftGap} (${rec.liftReason}) ${rec.ok ? "DETECTED" : "!! " + (rec.issues || []).join("; ")}`);
    fs.writeFileSync(path.join(OUT, "lift-all.json"), JSON.stringify({ move: MOVE, results }, null, 1));
  }
}
await browser.close();
const ok = results.filter((r) => r.ok).length;
const summary = { total: results.length, detected: ok, missed: results.length - ok, move: MOVE,
  missedLevels: results.filter((r) => !r.ok).map((r) => ({ gameId: r.gameId, level: r.level, base: r.baseGap, lift: r.liftGap, reason: r.liftReason, issue: (r.issues || [])[0] })) };
fs.writeFileSync(path.join(OUT, "lift-summary.json"), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log("LIFT CONTROL DONE");
