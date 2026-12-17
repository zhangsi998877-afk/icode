import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = "26117711", LEVEL = 112;
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "api", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(9000);
const out = await page.evaluate(() => {
  const keys = (o) => { try { return Object.keys(o || {}).slice(0, 80); } catch (e) { return ["ERR"]; } };
  const br = window.bridge;
  const proto = br && Object.getPrototypeOf(br);
  const r = {
    bridgeOwn: keys(br),
    bridgeProto: proto ? Object.getOwnPropertyNames(proto).slice(0, 80) : null,
    bridgeFns: [],
    Dev: window.Dev ? (typeof window.Dev) : null,
    DevKeys: window.Dev ? keys(window.Dev) : null,
    mapNode: window._map ? window._map.name : null,
    mapChildren: window._map ? window._map.children.length : null,
    levelData: null,
  };
  try { r.levelData = br && br.getCurrentLevelData ? br.getCurrentLevelData() : null; } catch (e) { r.levelData = "ERR:" + e.message; }
  try {
    for (const k of Object.getOwnPropertyNames(br || {})) { const v = br[k]; if (typeof v === "function") r.bridgeFns.push(k + "/" + (v.length)); }
  } catch (e) {}
  return r;
});
console.log("OWN:", JSON.stringify(out.bridgeOwn)); console.log("FNS:", JSON.stringify(out.bridgeFns)); console.log("PROTO:", JSON.stringify(out.bridgeProto));
await browser.close();

