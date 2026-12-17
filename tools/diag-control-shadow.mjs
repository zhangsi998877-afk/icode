// Diagnostic: in the negative control the Dev keeps being painted, so the
// "support" found under its feet may be the Dev's own soft shadow instead of
// real terrain. This tool prints exactly which pixels of the control frame
// differ from the background-only frame in the band under the Dev.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import { encodePng } from "./lib/crop-png.mjs";
import fs from "node:fs"; import path from "node:path";

const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117701";
const LEVEL = Number(process.argv[3] || 61);
const OUT = path.join("evidence", "104-control-shadow");
fs.mkdirSync(OUT, { recursive: true });

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME,
})).json()).data;
const phone = "135" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "diag", grade: 4, language: "python" }),
});
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(120000);

const load = async () => {
  await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
  await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 90000);
  for (let i = 0; i < 160; i++) {
    const busy = await page.evaluate(() => { try { return cc.loader.getPercent() < 1; } catch (e) { return false; } });
    if (!busy) break;
    await page.waitForTimeout(250);
  }
};
const settle = async () => {
  const canvas = await page.$("canvas");
  await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  for (let i = 0; i < 25; i++) {
    const a = decodePng(await canvas.screenshot());
    await page.waitForTimeout(260);
    const b = decodePng(await canvas.screenshot());
    let ch = 0;
    for (let k = 0; k < a.data.length; k += 4) if (Math.abs(a.data[k] - b.data[k]) > 24) ch++;
    if (ch < a.width * a.height * 0.002) return;
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    await page.waitForTimeout(240);
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  }
};
const pxDiffBox = (a, b, thr = 24) => {
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) {
    const i = (y * a.width + x) * 4;
    const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (d > thr) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
};

await load(); await settle();
const canvas = await page.$("canvas");
const s1 = decodePng(await canvas.screenshot());
await page.evaluate(() => {
  const m = window._map;
  (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) c.active = false; walk(c); } })(m);
});
await page.waitForTimeout(300);
const s2 = decodePng(await canvas.screenshot());
const dev = pxDiffBox(s1, s2);
console.log("dev box", JSON.stringify(dev.bbox), "pixels", dev.changed);

// control state
await load(); await settle();
const canvas2 = await page.$("canvas");
await page.evaluate(() => {
  const m = window._map;
  (function walk(n) {
    for (const c of n.children) {
      if (/^ground_/.test(c.name)) c.active = false;
      if (c.getComponent && (c.getComponent("AirShip") || c.getComponent("HighGround"))) c.active = false;
      if (c.name === "FLYER") c.active = false;
      walk(c);
    }
  })(m);
});
await page.waitForTimeout(400);
const cVis = decodePng(await canvas2.screenshot());
await page.evaluate(() => {
  const m = window._map;
  const comp = (m._components || []).find((c) => c.tiledMap);
  if (comp) comp.node.active = false;
});
await page.waitForTimeout(300);
const cBg = decodePng(await canvas2.screenshot());

// which pixels under the Dev differ between the control frame and the
// background-only frame?
const b = dev.bbox;
const rows = [];
for (let y = b.y + b.h - 4; y < Math.min(cVis.height, b.y + b.h + 40); y++) {
  let hits = 0; const sample = [];
  for (let x = b.x; x < b.x + b.w; x++) {
    const k = (y * cVis.width + x) * 4;
    const d = Math.abs(cVis.data[k] - cBg.data[k]) + Math.abs(cVis.data[k + 1] - cBg.data[k + 1]) + Math.abs(cVis.data[k + 2] - cBg.data[k + 2]);
    if (d > 24) { hits++; if (sample.length < 4) sample.push([x, cVis.data[k], cVis.data[k + 1], cVis.data[k + 2], cBg.data[k], cBg.data[k + 1], cBg.data[k + 2]]); }
  }
  if (hits) rows.push({ y, dy: y - (b.y + b.h) + 1, hits, sample });
}
console.log("rows under the Dev that still differ from the background:");
for (const r of rows) console.log("  y=" + r.y, "dy=" + r.dy, "hits=" + r.hits, JSON.stringify(r.sample));

// write a magnified crop of the control frame around the Dev
const W = 160, H = 120, S = 4;
const ox = Math.max(0, b.x - 40), oy = Math.max(0, b.y + b.h - 60);
const out = Buffer.alloc(W * S * H * S * 4, 0);
for (let j = 0; j < H * S; j++) for (let i = 0; i < W * S; i++) {
  const sx = Math.min(cVis.width - 1, ox + Math.floor(i / S));
  const sy = Math.min(cVis.height - 1, oy + Math.floor(j / S));
  cVis.data.copy(out, (j * W * S + i) * 4, (sy * cVis.width + sx) * 4, (sy * cVis.width + sx) * 4 + 4);
}
const f = path.join(OUT, `${GAME}-L${LEVEL}-control.png`);
fs.writeFileSync(f, encodePng(W * S, H * S, out));
console.log("saved", f);
await browser.close();
