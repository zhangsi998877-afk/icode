import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = "26117711", LEVEL = 51;
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "136" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "p", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(3000);
await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
await page.waitForTimeout(300);
const canvas = await page.$("canvas");
fs.writeFileSync("evidence/102-dev-grounding/L051-normal.png", await canvas.screenshot());
const info = await page.evaluate(() => {
  const m = window._map;
  const comp = (m._components || []).find((c) => c.tiledMap);
  comp.tileMapNode.active = false;
  (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("AirShip")) c.active = false; walk(c); } })(m);
  // list the nodes that are still active under the Dev's cell
  const dev = (function () { let d = null; (function walk(n) { for (const c of n.children) { if (c.getComponent && c.getComponent("QiQi")) d = c.getComponent("QiQi"); walk(c); } })(m); return d; })();
  const still = [];
  (function walk(n, d) {
    for (const c of n.children) {
      if (c.active) still.push("  ".repeat(d) + c.name + " [" + (c._components || []).map((x) => (x.__scriptAsset && x.__scriptAsset._name) || (x.constructor && x.constructor.name)).join(",") + "]");
      walk(c, d + 1);
    }
  })(m, 0);
  return { dev: dev && { x: dev.curPosX, y: dev.curPosY, pos: dev.node.position }, still: still.slice(0, 60) };
});
await page.waitForTimeout(400);
fs.writeFileSync("evidence/102-dev-grounding/L051-control.png", await canvas.screenshot());
console.log(JSON.stringify(info, null, 1));
await browser.close();
