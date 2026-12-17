import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117701", LEVEL = Number(process.argv[3] || 4);
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "d", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(120000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(5000);
const d = await page.evaluate(() => {
  const out = { nodes: [], ships: [], skeletons: [] };
  (function walk(n, depth) {
    if (depth > 6) return;
    out.nodes.push("  ".repeat(depth) + n.name + " active=" + n.active);
    let a = null; try { a = n.getComponent && n.getComponent("AirShip"); } catch (e) {}
    if (a) out.ships.push({ node: n.name, active: n.active, opacity: n.opacity, scale: { x: n.scaleX, y: n.scaleY }, pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) }, spine: !!a.spine, spineData: !!(a.spine && a.spine.skeletonData), anims: (() => { try { return a.spine && a.spine.getCurrent(0) ? a.spine.getCurrent(0).animation.name : null; } catch (e) { return "err:" + e.message; } })(), textures: (() => { try { return a.spine && a.spine.skeleton && a.spine.skeleton.textures ? a.spine.skeleton.textures.length : -1; } catch (e) { return -2; } })() });
    for (const c of n.children || []) walk(c, depth + 1);
  })(window._map, 0);
  return out;
});
console.log("ships:", JSON.stringify(d.ships, null, 1));
console.log("tree:\n" + d.nodes.join("\n"));
await browser.close();
