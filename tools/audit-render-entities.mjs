import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng, diffImages } from "./lib/png.mjs";
import { writeFileSync, mkdirSync } from "node:fs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const OUT = process.argv[4] || "evidence/96-render-audit";
mkdirSync(OUT, { recursive: true });
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "x1234567", name: "a", grade: 4, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(90000);
const failed = [];
page.on("response", (r) => { if (r.status() >= 400) failed.push(r.status() + " " + r.url()); });
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(8000);

const canvas = await page.$("canvas");
const shot = async () => decodePng(await canvas.screenshot());

const nodes = await page.evaluate(() => {
  const cc = window.cc;
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc.getComponent("MapComponent");
  const out = [];
  const walk = (node, path) => {
    for (const ch of (node.children || [])) {
      const p = path + "/" + ch.name;
      const comps = (ch._components || []).map(c => (c && c.constructor && c.constructor.name) || (c && c.__type__) || "?").join(",");
      out.push({ path: p, name: ch.name, comps, active: ch.active, x: Math.round(ch.x), y: Math.round(ch.y), z: ch.zIndex, scaleX: +ch.scaleX.toFixed(3), scaleY: +ch.scaleY.toFixed(3) });
      walk(ch, p);
    }
  };
  walk(mc, "mapContainer");
  return out;
});

const results = [];
// Baseline noise between two consecutive frames
const n1 = await shot(); await page.waitForTimeout(200); const n2 = await shot();
const noise = diffImages(n1, n2);
log("noise changed px:", noise.changed);

// Only audit entity-like nodes (skip the tiled map layers and container)
const targets = nodes.filter(n => /AirShipNode|AIRSHIP|FLYER|Energy|Solar|qiqi|Ornament|StartTag/i.test(n.name));
log("entity-ish nodes:", targets.length);

for (const t of targets) {
  const before = await shot();
  await page.evaluate((p) => {
    const cc = window.cc;
    const n = cc.find(p);
    if (n) { window.__t = n; n.active = false; }
  }, t.path);
  await page.waitForTimeout(220);
  const after = await shot();
  await page.evaluate(() => { if (window.__t) { window.__t.active = true; window.__t = null; } });
  await page.waitForTimeout(120);
  const d = diffImages(before, after);
  const renders = d.changed > Math.max(400, noise.changed * 3);
  results.push({ ...t, renders, changedPx: d.changed, bbox: d.bbox });
  log((renders ? "RENDERS " : "INVISIBLE") + "  " + t.name.padEnd(18) + " comps=" + t.comps.padEnd(20) + " changed=" + String(d.changed).padStart(7) + " bbox=" + JSON.stringify(d.bbox));
}

writeFileSync(`${OUT}/${GAME}-L${LEVEL}-render-audit.json`, JSON.stringify({ game: GAME, level: LEVEL, noise: noise.changed, results, failed }, null, 1));
writeFileSync(`${OUT}/${GAME}-L${LEVEL}.png`, await canvas.screenshot());
const inv = results.filter(r => !r.renders);
log("INVISIBLE entities:", inv.length, inv.map(i => i.name).join(","));
await browser.close();
