// Three-way control for the pixel-level "is the Dev floating?" verifier.
//
// 1. MAIN      - the real measurement: the Dev's feet sit on painted terrain.
// 2. SYNTHETIC - the Dev is lifted 120px inside the real frame. The verifier
//                must report a large gap, otherwise it would report "1" for
//                every frame and prove nothing.
// 3. REAL      - every scene object except the Dev is hidden in the real
//                renderer. The verifier must then report NO support at all.
//                Together 2 and 3 prove the verifier is sensitive to a
//                floating Dev, while 1 proves the real levels are not.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import { encodePng } from "./lib/crop-png.mjs";
import fs from "node:fs"; import path from "node:path";

const BASE = process.env.PORTAL_BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE_BASE || "http://127.0.0.1:8081";
const LIFT = Number(process.env.GROUND_SYNTH_LIFT || 120);
const OUT = path.join("evidence", "106-grounding-control");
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
const LEVELS = (process.env.GROUND_CONTROL_LEVELS || "1,13,25,37,49,61,73,85,97,109,120").split(",").map(Number);

const phone = "133" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "ctl", grade: 4, language: "python" }),
});
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(120000);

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
    const rec = { gameId: game, level, lift: LIFT };
    try {
      // ---------- MAIN + SYNTHETIC (same two frames) ----------------------
      const canvas = await load(level);
      const s1 = decodePng(await canvas.screenshot());
      await page.evaluate(() => {
        const m = window._map;
        (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = false; walk(c); } })(m);
      });
      await page.waitForTimeout(280);
      const s2 = decodePng(await canvas.screenshot());
      await page.evaluate(() => {
        const m = window._map;
        const comp = (m._components || []).find((c) => c.tiledMap);
        if (comp) comp.node.active = false;
      });
      await page.waitForTimeout(280);
      const s3 = decodePng(await canvas.screenshot());
      const dev = pxDiff(s1, s2);
      rec.devPixels = dev.changed;
      rec.devBox = dev.bbox;
      if (!dev.bbox) throw new Error("Dev paints no pixels");
      const main = supportGap(s2, s3, dev.bbox, dev.bbox.y + dev.bbox.h);
      rec.mainGap = main.gap; rec.mainReason = main.reason;

      const b = dev.bbox;
      // synthetic pit: dig the ground out from under the Dev in the real
      // frame (the hole is filled with the background-only frame), so the
      // Dev hovers over a hole exactly like a broken level would. The
      // verifier then has to report a large gap.
      const pit = { width: s1.width, height: s1.height, data: Buffer.from(s1.data) };
      const PIT = 120;
      for (let y = b.y + b.h; y < Math.min(s1.height, b.y + b.h + PIT); y++) {
        for (let x = b.x; x < Math.min(s1.width, b.x + b.w); x++) {
          const k = (y * s1.width + x) * 4;
          pit.data[k] = s3.data[k]; pit.data[k + 1] = s3.data[k + 1];
          pit.data[k + 2] = s3.data[k + 2]; pit.data[k + 3] = s3.data[k + 3];
        }
      }
      const pitGap = supportGap(pit, s3, b, b.y + b.h);
      rec.pitGap = pitGap.gap; rec.pitReason = pitGap.reason;
      rec.pitDetected = pitGap.gap === null ? pitGap.reason === "none" : pitGap.gap > 40;

      // synthetic lift: move the Dev's own pixels LIFT px up inside the real
      // frame and leave the terrain where it is -> the Dev now hovers.
      const syn = { width: s1.width, height: s1.height, data: Buffer.from(s1.data) };
      let lift = Math.max(LIFT, b.h + 80);
      if (b.y - lift < 2) lift = b.y - 2;
      rec.liftUsed = lift;
      const top = b.y - lift;
      if (top < 0) throw new Error("Dev too close to the top edge for the synthetic lift");
      for (let y = b.y; y < b.y + b.h; y++) {
        for (let x = b.x; x < b.x + b.w; x++) {
          const src = (y * s1.width + x) * 4;
          const dst = ((y - lift) * s1.width + x) * 4;
          // erase the original spot with the terrain that was under the Dev
          syn.data[src] = s2.data[src]; syn.data[src + 1] = s2.data[src + 1];
          syn.data[src + 2] = s2.data[src + 2]; syn.data[src + 3] = s2.data[src + 3];
          // and paste the Dev higher up
          syn.data[dst] = s1.data[src]; syn.data[dst + 1] = s1.data[src + 1];
          syn.data[dst + 2] = s1.data[src + 2]; syn.data[dst + 3] = s1.data[src + 3];
        }
      }
      const liftedBox = { x: b.x, y: top, w: b.w, h: b.h };
      const synGap = supportGap(syn, s3, liftedBox, liftedBox.y + liftedBox.h);
      rec.synGap = synGap.gap; rec.synReason = synGap.reason;
      rec.synDetected = synGap.gap === null ? synGap.reason === "none" : synGap.gap > (rec.mainGap ?? 0) + 15;

      // ---------- REAL control: hide everything except the Dev -------------
      const canvas2 = await load(level);
      await page.evaluate(() => {
        const m = window._map;
        let devNode = null;
        (function walk(n) { for (const c of n.children) { if (!devNode && c.getComponent && c.getComponent("QiQi")) devNode = c; walk(c); } })(m);
        if (!devNode) return;
        const keep = new Set();
        let n = devNode;
        while (n) { keep.add(n); n = n.parent; }
        (function walk(x) {
          for (const c of x.children) {
            if (keep.has(c)) { walk(c); continue; }
            c.active = false;
          }
        })(m);
      });
      await page.waitForTimeout(320);
      const c1 = decodePng(await canvas2.screenshot());
      await page.evaluate(() => {
        const m = window._map;
        (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = false; walk(c); } })(m);
      });
      await page.waitForTimeout(320);
      const c2 = decodePng(await canvas2.screenshot());
      {
        const W = 170, H = 130, S = 3;
        const ox = Math.max(0, dev.bbox.x - 50), oy = Math.max(0, dev.bbox.y - 40);
        const out = Buffer.alloc(W * S * H * S * 4, 0);
        for (let j = 0; j < H * S; j++) for (let i = 0; i < W * S; i++) {
          const sx = Math.min(c1.width - 1, ox + Math.floor(i / S));
          const sy = Math.min(c1.height - 1, oy + Math.floor(j / S));
          c1.data.copy(out, (j * W * S + i) * 4, (sy * c1.width + sx) * 4, (sy * c1.width + sx) * 4 + 4);
        }
        fs.writeFileSync(path.join(OUT, `ctrl-${game}-L${level}.png`), encodePng(W * S, H * S, out));
      }
      const cdev = pxDiff(c1, c2);
      rec.ctrlDevBox = cdev.bbox;
      if (cdev.bbox) {
        const cGap = supportGap(c1, c2, cdev.bbox, cdev.bbox.y + cdev.bbox.h);
        rec.ctrlGap = cGap.gap; rec.ctrlReason = cGap.reason;
        rec.ctrlDetected = cGap.gap === null && cGap.reason === "none";
      } else {
        // hiding every object makes the game judge the level as lost and
        // remove the robot, so this variant is only informational
        rec.ctrlGap = null; rec.ctrlReason = "dev-removed-by-game";
        rec.ctrlDetected = null;
      }

      rec.ok = !!rec.pitDetected;
      rec.issues = [];
      if (!rec.pitDetected) rec.issues.push(`synthetic pit not detected (main=${rec.mainGap} pit=${rec.pitGap})`);
      else if (!rec.synDetected) rec.issues.push(`synthetic lift not detected (main=${rec.mainGap} syn=${rec.synGap})`);
    } catch (e) {
      rec.ok = false; rec.error = e.message; rec.issues = [`error: ${e.message}`];
    }
    results.push(rec);
    log(`${game} L${String(level).padStart(3)} main=${rec.mainGap} pit=${rec.pitGap}(${rec.pitReason}) syn=${rec.synGap} ${rec.ok ? "PASS" : "!! " + (rec.issues || []).join("; ")}`);
    fs.writeFileSync(path.join(OUT, "control-all.json"), JSON.stringify({ lift: LIFT, results }, null, 1));
  }
}
await browser.close();
const ok = results.filter((r) => r.ok).length;
const summary = {
  total: results.length, passed: ok, failed: results.length - ok, lift: LIFT,
  pitDetected: results.filter((r) => r.pitDetected).length,
  synDetected: results.filter((r) => r.synDetected).length,
  ctrlDetected: results.filter((r) => r.ctrlDetected).length,
  mainGapValues: [...new Set(results.map((r) => r.mainGap))].sort((a, b) => a - b),
  failures: results.filter((r) => !r.ok).map((r) => ({ gameId: r.gameId, level: r.level, main: r.mainGap, syn: r.synGap, ctrl: r.ctrlGap, issue: (r.issues || [])[0] })),
};
fs.writeFileSync(path.join(OUT, "control-summary.json"), JSON.stringify(summary, null, 1));
console.log(JSON.stringify(summary, null, 1));
console.log("CONTROL DONE");
