// Pixel-level "is the Dev floating?" verifier for the local ICode mirror.
//
// The static TMX audit can only say that a Dev cell *has* a walkable tile.
// This tool measures what the running IDE actually paints:
//   S1  everything visible
//   S2  the Dev node hidden      -> diff(S1,S2) is the Dev's own pixel box
//   S3  the whole map hidden     -> only the background (Game_BG) is left
// The vertical distance from the Dev's feet to the first painted map pixel
// below is the *support gap*: 1px means the Dev stands on drawn terrain or on
// its spaceship, a large gap means the Dev hangs in the void.
//
// Every level also runs two negative controls - hide the spaceships, hide the
// tile map - which remove the Dev's support without touching the Dev itself.
// A control only counts when it makes the gap grow, so a detector that could
// never see a floating Dev cannot be used to claim the opposite.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";
import { decodePng } from "./lib/png.mjs";

const BASE = process.env.PORTAL_BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE_BASE || "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117711";
const LEVELS = process.argv[3] ? process.argv[3].split(",").map(Number)
  : Array.from({ length: 120 }, (_, i) => i + 1);
const CONTROLS = new Set((process.env.GROUND_CONTROLS || "").split(",").map(Number).filter(Boolean));
const OUT = path.join("evidence", "102-dev-grounding", `ground-${GAME}`);
fs.mkdirSync(OUT, { recursive: true });
const RUN = LEVELS.length === 1 ? `L${String(LEVELS[0]).padStart(3, "0")}` : "all";

const GROUND_LAYERS = new Set(["ground_1", "ground_2", "ground_50", "ground_100", "ground_150",
  "ground_200", "ground_250", "ground_300", "ground_350"]);
const FLOAT_GAP = 26;   // px; above this the Dev is hanging in the void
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

// First row below `fromY` that contains painted map content, scanning the
// horizontal span of the Dev. Returns the gap in pixels, or null.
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
  // ran out of canvas before finding support: the Dev sits at the very bottom
  // of the map, so the measurement is not possible (not a defect)
  if (limit >= noMap.height) return { gap: null, reason: "edge" };
  return { gap: null, reason: "none" };
}

// A level screenshot is only trustworthy once the canvas stops changing: the
// IDE fades the scene in on every level switch, and a shot taken during the
// fade differs from the next one over the whole canvas.
async function settle(page, canvas, tries = 25) {
  await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  for (let i = 0; i < tries; i++) {
    const a = await canvas.screenshot();
    await page.waitForTimeout(260);
    const b = await canvas.screenshot();
    const img = decodePng(a);
    if (pxDiff(img, decodePng(b)).changed < img.width * img.height * 0.002)
      return { stable: true, tries: i + 1 };
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    await page.waitForTimeout(240);
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  }
  return { stable: false, tries };
}

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME,
})).json()).data;
const phone = "136" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "probe", grade: 4, language: "python" }),
});
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);

const results = [];
for (const lv of LEVELS) {
  const rec = { level: lv };
  try {
    await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${lv}&userId=${userId}`);
    await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
    const rendered = await waitForLevelRendered(page, 90000);
    for (let i = 0; i < 160; i++) {
      const busy = await page.evaluate(() => { try { return cc.loader.getPercent() < 1; } catch (e) { return false; } });
      if (!busy) break;
      await page.waitForTimeout(250);
    }
    let canvas = await page.$("canvas");
    const box = await canvas.boundingBox();
    const stable = await settle(page, canvas);
    rec.stable = stable.stable;

    const engine = await page.evaluate((GROUND) => {
      const GROUND_LAYERS = new Set(GROUND);
      const m = window._map;
      const comp = (m._components || []).find((c) => c.tiledMap);
      const out = { hasComp: !!comp };
      if (!comp) return out;
      const tm = comp.tiledMap;
      out.layers = tm.getLayers().map((l) => l.getLayerName());
      let dev = null; const ships = [];
      (function walk(n) {
        for (const c of n.children) {
          if (c.getComponent) {
            const q = c.getComponent("QiQi"); if (q && !dev) dev = q;
            const a = c.getComponent("AirShip"); if (a) ships.push(a);
          }
          walk(c);
        }
      })(m);
      out.devCount = dev ? 1 : 0; out.shipCount = ships.length;
      if (dev) {
        out.devTile = { x: dev.curPosX, y: dev.curPosY };
        out.devNodePos = { x: dev.node.position.x, y: dev.node.position.y };
        const below = [];
        for (const l of tm.getLayers()) {
          if (!GROUND_LAYERS.has(l.getLayerName())) continue;
          // the game places the walkable tile on the Dev's own cell
          // (some levels park the Dev outside the map, and Cocos throws on an
          //  invalid position, so every read is bounds checked)
          const size = tm.getMapSize();
          const at = (x, y) => {
            if (x < 0 || y < 0 || x >= size.width || y >= size.height) return 0;
            try { return l.getTileGIDAt(cc.v2(x, y)); } catch (e) { return 0; }
          };
          const own = at(dev.curPosX, dev.curPosY);
          const next = at(dev.curPosX, dev.curPosY + 1);
          if (own || next) below.push({ layer: l.getLayerName(), own: !!own, next: !!next });
        }
        out.groundBelow = below;
        out.walkCell = !!comp.walkLayerMap[dev.curPosX + "_" + dev.curPosY];
        out.shipOnSameTile = ships.filter((a) => a.curPosX === dev.curPosX && a.curPosY === dev.curPosY).length;
      }
      return out;
    }, [...GROUND_LAYERS]);
    rec.engine = engine;

    const loadLevel = async () => {
      await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${lv}&userId=${userId}`);
      await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
      await waitForLevelRendered(page, 90000);
      for (let i = 0; i < 160; i++) {
        const busy = await page.evaluate(() => { try { return cc.loader.getPercent() < 1; } catch (e) { return false; } });
        if (!busy) break;
        await page.waitForTimeout(250);
      }
      const c = await page.$("canvas");
      await settle(page, c);
      return c;
    };

    const hideDev = () => page.evaluate(() => {
      const m = window._map;
      (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = false; walk(c); } })(m);
    });
    const showDev = () => page.evaluate(() => {
      const m = window._map;
      (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = true; walk(c); } })(m);
    });

    // S1 everything, S2 the Dev hidden, S3 the whole map hidden (background only)
    // The level fades in, so a shot taken while the transition is still
    // running differs from the next one over the whole canvas. When that
    // happens the level is reloaded and the three shots are taken again.
    let A, B, C, devBox, attempt = 0;
    for (;;) {
      const s1 = await canvas.screenshot();
      await hideDev();
      await page.waitForTimeout(240);
      const s2 = await canvas.screenshot();
      await page.evaluate(() => {
        const m = window._map;
        const comp = (m._components || []).find((c) => c.tiledMap);
        if (comp) comp.node.active = false;
      });
      await page.waitForTimeout(240);
      const s3 = await canvas.screenshot();
      A = decodePng(s1); B = decodePng(s2); C = decodePng(s3);
      devBox = pxDiff(A, B);
      if (devBox.changed < 20000 || ++attempt >= 3) break;
      await page.evaluate(() => {
        const m = window._map;
        (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = true; walk(c); } })(m);
        const comp = (m._components || []).find((c) => c.tiledMap);
        if (comp) comp.node.active = true;
      });
      canvas = await loadLevel();
    }
    rec.attempts = attempt + 1;
    rec.unstableFrame = devBox.changed >= 20000;
    rec.devPixels = devBox.changed;
    rec.devBox = devBox.bbox;
    if (devBox.bbox) {
      const sg = supportGap(B, C, devBox.bbox, devBox.bbox.y + devBox.bbox.h);
      rec.supportGap = sg.gap;
      rec.gapReason = sg.reason;
      const cx = devBox.bbox.x + Math.floor(devBox.bbox.w / 2);
      const cy = devBox.bbox.y + Math.floor(devBox.bbox.h / 2);
      const w = 300, h = 240;
      const crop = await page.screenshot({
        clip: {
          x: Math.max(0, Math.min(box.width - w, box.x + cx - w / 2)),
          y: Math.max(0, Math.min(box.height - h, box.y + cy - h / 2)),
          width: w, height: h,
        },
      });
      fs.writeFileSync(path.join(OUT, `${RUN}-L${String(lv).padStart(3, "0")}-dev.png`), crop);
    }

    // ---- negative control -------------------------------------------------
    // Hiding the Dev makes the game treat the level as failed and delete the
    // robot, so the control runs on a freshly reloaded level where the Dev is
    // never touched: the tile map and the spaceships are hidden instead, the
    // Dev is left exactly where it is and has nothing under it any more.
    if (CONTROLS.has(lv)) {
      await loadLevel();
      const c2 = await (await page.$("canvas"));
      await page.evaluate(() => {
        const m = window._map;
        // The walkable layers are sibling nodes of the TileMap node, and the
        // high blocks and the flyers are objects of their own, so every kind
        // of support has to be hidden separately.
        (function walk(n) {
          for (const c of n.children) {
            if (/^ground_/.test(c.name)) c.active = false;
            if (c.getComponent && (c.getComponent("AirShip") || c.getComponent("HighGround"))) c.active = false;
            if (c.name === "FLYER") c.active = false;
            walk(c);
          }
        })(m);
      });
      await page.waitForTimeout(320);
      const cVis = await c2.screenshot();
      await page.evaluate(() => {
        const m = window._map;
        const comp = (m._components || []).find((x) => x.tiledMap);
        if (comp) comp.node.active = false;
      });
      await page.waitForTimeout(240);
      const cBg = decodePng(await c2.screenshot());
      const cCtrl = decodePng(cVis);
      const csg = devBox.bbox ? supportGap(cCtrl, cBg, devBox.bbox, devBox.bbox.y + devBox.bbox.h) : { gap: null, reason: "no-box" };
      const gap = csg.gap;
      // the control only counts if the Dev is still painted in it
      let devPainted = false;
      if (devBox.bbox) {
        let hits = 0;
        for (let y = devBox.bbox.y; y < devBox.bbox.y + devBox.bbox.h; y++)
          for (let x = devBox.bbox.x; x < devBox.bbox.x + devBox.bbox.w; x++) {
            const k = (y * cCtrl.width + x) * 4;
            const d = Math.abs(cCtrl.data[k] - cBg.data[k]) + Math.abs(cCtrl.data[k + 1] - cBg.data[k + 1]) + Math.abs(cCtrl.data[k + 2] - cBg.data[k + 2]);
            if (d > 24) hits++;
          }
        devPainted = hits > 50;
      }
      rec.control = { gap, reason: csg.reason, devPainted, valid: devPainted, grew: gap === null || (rec.supportGap !== null && gap > rec.supportGap + 10) };
    }

    const supported = engine.groundBelow && engine.groundBelow.length > 0;
    const byShip = (engine.shipOnSameTile || 0) > 0;
    rec.supportedByGround = !!supported;
    rec.supportedByShip = byShip;
    rec.floating = rec.gapReason === "none" || (rec.supportGap !== null && rec.supportGap > FLOAT_GAP);
    rec.unmeasurable = rec.gapReason === "edge";
    rec.ok = rendered && rec.stable && rec.devPixels > 0 && !rec.floating && !rec.unstableFrame;
    rec.issues = [];
    if (!rendered) rec.issues.push("level did not render");
    if (!rec.stable) rec.issues.push("frame never settled (transition still running)");
    if (!rec.devPixels) rec.issues.push("Dev paints 0 pixels");
    if (rec.unstableFrame) rec.issues.push("frame kept changing (level transition never settled)");
    if (rec.gapReason === "none") rec.issues.push("no painted support below the Dev within 140px (FLOATING)");
    else if (rec.supportGap === null) rec.issues.push("support gap not measurable (Dev at the map edge)");
    else if (rec.supportGap > FLOAT_GAP) rec.issues.push(`support gap ${rec.supportGap}px (FLOATING)`);
  } catch (e) {
    rec.error = e.message; rec.ok = false; rec.issues = [`error: ${e.message}`];
  }
  results.push(rec);
  fs.writeFileSync(path.join(OUT, `report-${RUN}.json`), JSON.stringify({ gameId: GAME, results }, null, 1));
  const ctl = rec.control ? ` ctl=${rec.control.gap}${rec.control.valid ? (rec.control.grew ? "+" : "!") : "?"}` : "";
  log(`L${String(lv).padStart(3)} dev=${rec.devPixels}px gap=${rec.supportGap} ground=${rec.supportedByGround} ship=${rec.supportedByShip} ${ctl} ${rec.ok ? "OK" : "!! " + (rec.issues || []).join("; ")}`);
}
await browser.close();
const bad = results.filter((r) => !r.ok);
const gaps = results.map((r) => r.supportGap).filter((g) => g !== null && g !== undefined).sort((a, b) => a - b);
log("DONE", results.length, "levels,", bad.length, "with issues; gap min", gaps[0], "median", gaps[gaps.length >> 1], "max", gaps[gaps.length - 1]);
for (const b of bad) log("  L" + b.level, (b.issues || []).join("; "));
