// EXACT comparison of the local replica against production for one level.
//
//  * production page : production JS/Spine/PNG/TMX + production session, level
//                      pointer answered locally (production progress untouched)
//  * local page      : local mirror (byte-identical assets) + local session
//
// The animated Spine sprites (energy capsules, thrusters) are at different
// animation phases on the two pages, so a raw pixel diff is meaningless.
// The scene graph is the real content: node names, world positions, sprite-frame
// names and skeleton names. Those must match exactly.
import crypto from "node:crypto";
import fs from "node:fs"; import path from "node:path";
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const ACCT = process.env.ICODE_ACCT || "13800000003";
const PW   = process.env.ICODE_PW   || "IcodeDemo2026";
const IDE = "http://127.0.0.1:8081", PORTAL = "http://127.0.0.1:8080";
const OUT = "evidence/119-prod-vs-local"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const md5 = (v) => crypto.createHash("md5").update(v).digest("hex");

// ---- scene-graph probe, runs identically on both pages
const GRAPH = () => {
  const cc = window.cc;
  const root = cc.find("Canvas/dragNode/container/mapContainer");
  const out = [];
  const q = (n) => Math.round(n * 100) / 100;
  (function walk(n, path) {
    const w = n.convertToWorldSpaceAR(cc.v2(0, 0));
    const rec = { path, name: n.name, world: [q(w.x), q(w.y)], node: [q(n.x), q(n.y)], scale: [q(n.scaleX), q(n.scaleY)], active: n.active };
    const sp = n.getComponent && n.getComponent(cc.Sprite);
    if (sp) rec.frame = sp.spriteFrame ? { name: sp.spriteFrame.name, uuid: sp.spriteFrame.uuid } : null;
    const sk = n.getComponent && n.getComponent("sp.Skeleton");
    if (sk) rec.skeleton = sk.skeletonData ? sk.skeletonData.name : null;
    out.push(rec);
    n.children.forEach((c, i) => walk(c, path + "/" + c.name + "[" + i + "]"));
  })(root, root.name);
  const m = window._map;
  const ships = [], devs = [];
  if (!m) return { out, ships, devs, hasMap: false, canvas: { w: cc.game.canvas.width, h: cc.game.canvas.height } };
  (function walk(n) { for (const c of n.children) {
    if (c.getComponent && c.getComponent("AirShip")) { const w = c.convertToWorldSpaceAR(cc.v2(0, 0)); ships.push({ name: c.name, world: [q(w.x), q(w.y)], node: [q(c.x), q(c.y)] }); }
    if (c.getComponent && c.getComponent("QiQi")) { const w = c.convertToWorldSpaceAR(cc.v2(0, 0)); devs.push({ name: c.name, world: [q(w.x), q(w.y)], node: [q(c.x), q(c.y)] }); }
    walk(c); } })(m);
  return { out, ships, devs, hasMap: true, canvas: { w: cc.game.canvas.width, h: cc.game.canvas.height } };
};

const AB = async (page, canvas) => {
  const hasMap = await page.evaluate(() => !!window._map);
  if (!hasMap) return { changed: -1, bbox: null, noMap: true };
  const hide = () => page.evaluate(() => { const m = window._map; (function w(n){for(const c of n.children){if(c.getComponent&&c.getComponent("AirShip"))c.active=false;w(c);}})(m); });
  const show = () => page.evaluate(() => { const m = window._map; (function w(n){for(const c of n.children){if(c.getComponent&&c.getComponent("AirShip"))c.active=true;w(c);}})(m); });
  // Freeze the game loop: the Spine sprites keep animating between two
  // screenshots, so an unfrozen diff measures the animation, not the ship.
  const freeze = () => page.evaluate(() => { try { cc.director.pause(); } catch (e) {} return !!cc.director._paused; });
  const thaw = () => page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
  const frozen = await freeze();
  await page.waitForTimeout(900);
  await show(); await page.waitForTimeout(1200);
  const A = decodePng(await canvas.screenshot());
  await hide(); await page.waitForTimeout(900);
  const B = decodePng(await canvas.screenshot());
  // RESTORE the ship before returning. The previous version left it hidden,
  // so every "LOCAL-*.png" screenshot was taken WITHOUT the spaceship and
  // looked like a missing-ship defect that was never actually there.
  await show(); await page.waitForTimeout(900);
  await thaw();
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  const w = Math.min(A.width, B.width), h = Math.min(A.height, B.height);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * A.width + x) * 4;
    const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i+1] - B.data[i+1]) + Math.abs(A.data[i+2] - B.data[i+2]);
    if (d > 24) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }, frozen };
};

// ---- production session
const lr = await fetch("https://service.icode.org.cn/user/userLogin", {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", Origin: "https://c.icode.org.cn" },
  body: new URLSearchParams({ email: ACCT, password: md5(PW) }).toString(),
});
const setCookies = lr.headers.getSetCookie ? lr.headers.getSetCookie() : [lr.headers.get("set-cookie")];
const prodCookies = [];
for (const line of setCookies || []) { const first = line.split(";")[0]; const i = first.indexOf("="); if (i < 1) continue;
  const dom = (/Domain=([^;]+)/i.exec(line) || [])[1] || "service.icode.org.cn";
  prodCookies.push({ name: first.slice(0, i), value: first.slice(i + 1), domain: dom, path: "/" }); }
log("production login", lr.status);

// ---- local student + pointer
const gi = (await (await fetch(`${PORTAL}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "133" + String(Date.now()).slice(-8);
const reg = await fetch(`${PORTAL}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "线上对照", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);

const browser = await launchIdeBrowser({ headless: true });
const localCookie = `icode_local_sid=${sid}; language=zh`;

async function runLocal() {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx); page.setDefaultTimeout(150000);
  await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await waitForLevelRendered(page, 90000); await page.waitForTimeout(12000);
  const graph = await page.evaluate(GRAPH);
  const canvas = await page.$("canvas");
  const ab = await AB(page, canvas);
  const shot = await canvas.screenshot();
  fs.writeFileSync(path.join(OUT, `LOCAL-${GAME}-L${LEVEL}.png`), shot);
  await ctx.close();
  return { graph, ab };
}

async function runProd() {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  await ctx.addCookies([...prodCookies, { name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }, { name: "language", value: "zh", domain: "ide.icode.org.cn", path: "/" }]);
  const page = await newIdePage(ctx); page.setDefaultTimeout(150000);
  async function forward(route, target) {
    const req = route.request(); const headers = { ...req.headers() };
    headers.cookie = localCookie; delete headers["content-length"]; delete headers["host"]; delete headers["origin"]; delete headers["referer"];
    try { const resp = await route.fetch({ url: target, method: req.method(), headers, timeout: 60000 }); return await route.fulfill({ response: resp }); }
    catch (e) { return route.fulfill({ status: 502, body: "{}" }); }
  }
  await ctx.route("https://ide.icode.org.cn/**", async (route) => {
    const u = new URL(route.request().url());
    if (!/^\/(game|GameConfig|foo|checkPointer|user|code|api)\//.test(u.pathname)) return route.continue();
    return forward(route, `${IDE}${u.pathname}${u.search}`);
  });
  await ctx.route("https://service.icode.org.cn/**", async (route) => {
    const u = new URL(route.request().url());
    if (!/^\/(user|game|checkPointer|code|api)\//.test(u.pathname)) return route.continue();
    return forward(route, `${PORTAL}${u.pathname}${u.search}`);
  });
  await page.goto(`https://ide.icode.org.cn/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 150000 });
  await page.waitForTimeout(26000);
  const graph = await page.evaluate(GRAPH);
  const canvas = await page.$("canvas");
  const ab = await AB(page, canvas);
  const shot = await canvas.screenshot();
  fs.writeFileSync(path.join(OUT, `PROD-${GAME}-L${LEVEL}.png`), shot);
  await ctx.close();
  return { graph, ab };
}

const local = await runLocal();
log("local graph nodes", local.graph.out.length, "ships", local.graph.ships.length, "shipAB", JSON.stringify(local.ab));
// PROD=0 gives a LOCAL-vs-LOCAL control: the same page loaded twice. Any
// difference it reports is animation timing / non-determinism, not a
// local-vs-production gap.
const prod = process.env.PROD === "0" ? await runLocal() : await runProd();
log("prod  graph nodes", prod.graph.out.length, "ships", prod.graph.ships.length, "shipAB", JSON.stringify(prod.ab));

// ---- exact scene-graph diff
const key = (r) => (process.env.IGNORE_INDEX === "1" ? r.path.replace(/\\[[0-9]+\\]/g, "") : r.path) + "|" + r.name + "|" + r.world.join(",") + "|" + (r.frame ? r.frame.name + ":" + r.frame.uuid : "") + "|" + (r.skeleton || "");
function diff(keyFn) {
  const lm = new Map(local.graph.out.map(r => [keyFn(r), r])), pm = new Map(prod.graph.out.map(r => [keyFn(r), r]));
  const ol = [...lm.keys()].filter(k => !pm.has(k));
  const op = [...pm.keys()].filter(k => !lm.has(k));
  const same = [...lm.keys()].filter(k => pm.has(k)).length;
  return { matched: same, onlyLocal: ol, onlyProd: op };
}
const strict = diff((r) => r.path + "|" + r.name + "|" + r.world.join(",") + "|" + (r.frame ? r.frame.name + ":" + r.frame.uuid : "") + "|" + (r.skeleton || ""));
// Sibling index can differ by one when one entity is created a tick earlier.
// Compare the CONTENT set (name + world + frame + skeleton), not the child order.
const loose = diff((r) => r.name + "|" + r.world.join(",") + "|" + (r.frame ? r.frame.name : "") + "|" + (r.skeleton || "") + "|" + r.active);
const onlyLocal = strict.onlyLocal, onlyProd = strict.onlyProd, same = strict.matched;
const result = {
  gameId: GAME, level: LEVEL, generatedAt: new Date().toISOString(),
  localNodes: local.graph.out.length, prodNodes: prod.graph.out.length,
  matched: same, onlyLocal, onlyProd,
  localShips: local.graph.ships, prodShips: prod.graph.ships,
  localDevs: local.graph.devs, prodDevs: prod.graph.devs,
  localShipAB: local.ab, prodShipAB: prod.ab,
  localHasMap: local.graph.hasMap, prodHasMap: prod.graph.hasMap,
  identical: onlyLocal.length === 0 && onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,
  contentIdentical: loose.onlyLocal.length === 0 && loose.onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,
  looseMatched: loose.matched, looseOnlyLocal: loose.onlyLocal, looseOnlyProd: loose.onlyProd,
  localGraph: local.graph.out, prodGraph: prod.graph.out,
};
fs.writeFileSync(path.join(OUT, `compare-${GAME}-L${LEVEL}.json`), JSON.stringify(result, null, 1));
console.log(JSON.stringify({ localHasMap: result.localHasMap, prodHasMap: result.prodHasMap, identical: result.identical, contentIdentical: result.contentIdentical, looseMatched: result.looseMatched, looseOnlyLocal: result.looseOnlyLocal.slice(0, 8), looseOnlyProd: result.looseOnlyProd.slice(0, 8), localNodes: result.localNodes, prodNodes: result.prodNodes, matched: same, onlyLocal: onlyLocal.length, onlyProd: onlyProd.length, localShipAB: local.ab, prodShipAB: prod.ab, localShips: local.graph.ships, prodShips: prod.graph.ships, localDevs: local.graph.devs, prodDevs: prod.graph.devs }, null, 1));
await browser.close();

