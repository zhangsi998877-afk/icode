// Pixel-level A/B for the Spine airship.
//
// "The AirShip component exists" proves nothing: a sp.Skeleton with no texture
// regions is a live node that draws nothing. So the ship is measured the same way
// the Dev was measured: screenshot the canvas, hide AirShipNode, screenshot again,
// and diff. Pixels that vanish belong to the ship.
//
// Run it twice, once with the Cocos .atlas descriptors present and once with them
// moved aside, to prove whether the descriptor layer is what makes the ship draw.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng, diffImages } from "./lib/png.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117701";
const LEVEL = Number(process.argv[3] || 4);
const TAG = process.argv[4] || "ab";
const OUT = "evidence/112-airship-ab";
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME,
})).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "ab", grade: 4, language: "python" }),
});
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);
const httpErrors = [];
page.on("response", (r) => { if (r.status() >= 400) httpErrors.push({ status: r.status(), url: r.url().replace(/^https?:\/\/[^/]+/, "") }); });

await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(6000);

const engine = await page.evaluate(() => {
  const found = [];
  (function walk(n) {
    let a = null; try { a = n.getComponent && n.getComponent("AirShip"); } catch (e) {}
    if (a) {
      const sk = a.spine && a.spine.skeleton;
      found.push({
        node: n.name, active: n.active, opacity: n.opacity, scaleX: n.scaleX,
        hasSkeletonData: !!(a.spine && a.spine.skeletonData),
        skeletonName: sk && sk.data && sk.data.name ? sk.data.name : null,
        textures: sk && sk.textures ? sk.textures.length : null,
        bones: sk && sk.bones ? sk.bones.length : null,
        slots: sk && sk.slots ? sk.slots.length : null,
        current: (() => { try { const c = a.spine.getCurrent(0); return c ? c.animation.name : null; } catch (e) { return null; } })(),
      });
    }
    for (const c of n.children || []) walk(c);
  })(window._map || cc.director.getScene());
  return found;
});
log("engine ships:", JSON.stringify(engine));

const canvas = await page.$("canvas");
const s1 = await canvas.screenshot();
await page.waitForTimeout(400);
const s2 = await canvas.screenshot();
if (decodePng(s1).data.length !== decodePng(s2).data.length) log("WARN canvas resized between frames");

// hide every AirShip node, wait for the frame to settle, shoot again
await page.evaluate(() => {
  window.__hiddenShips = [];
  (function walk(n) {
    let a = null; try { a = n.getComponent && n.getComponent("AirShip"); } catch (e) {}
    if (a && n.active) { n.active = false; window.__hiddenShips.push(n.name); }
    for (const c of n.children || []) walk(c);
  })(window._map || cc.director.getScene());
});
await page.waitForTimeout(1200);
const s3 = await canvas.screenshot();

fs.writeFileSync(path.join(OUT, `${TAG}-${GAME}-L${LEVEL}-with.png`), s1);
fs.writeFileSync(path.join(OUT, `${TAG}-${GAME}-L${LEVEL}-without.png`), s3);
await browser.close();

const A = decodePng(s1), B = decodePng(s3);
const d = diffImages(A, B, 24);
const box = d.bbox;
const report = {
  generatedAt: new Date().toISOString(), gameId: GAME, level: LEVEL, tag: TAG,
  engine, httpErrors,
  shipPixels: d.changed, box,
  stableFrameCheck: decodePng(s1).data.length === decodePng(s2).data.length ? "same-size" : "resized",
  shots: { with: `${TAG}-${GAME}-L${LEVEL}-with.png`, without: `${TAG}-${GAME}-L${LEVEL}-without.png` },
};
fs.writeFileSync(path.join(OUT, `${TAG}-${GAME}-L${LEVEL}.json`), JSON.stringify(report, null, 1));
console.log(`[${TAG}] ${GAME} L${LEVEL}  shipPixels=${d.changed}  box=${JSON.stringify(box)}  httpErrors=${httpErrors.length}`);
console.log("  engine:", JSON.stringify(engine));

