// What exactly is the Cocos asset loader waiting for in the hung cold load?
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "loader");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
function tanOf(img) { let t = 0; for (let i = 0; i < img.width * img.height; i++) { const j = i * 4; const r = img.data[j], g = img.data[j+1], b = img.data[j+2]; if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) t++; } return t; }
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "ld", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const ST = () => {
  const cc = window.cc; const out = {};
  const L = cc.loader;
  out.hasLoader = !!L;
  try { out.cacheKeys = L.cache ? Object.keys(L.cache).length : null; } catch (e) { out.cacheKeys = "E:" + e.message; }
  try { out.assets = L._assets ? Object.keys(L._assets).length : null; } catch (e) { out.assets = "E"; }
  try { const d = L.downloader; out.cur = d && d._curRequests ? d._curRequests.length : null; out.queue = d && d._queue ? d._queue.length : null;
    out.curDetail = d && d._curRequests ? d._curRequests.slice(0, 8).map((r) => (r && (r.url || r._url || (r.req && r.req.url))) || "?") : null;
    out.queueDetail = d && d._queue ? d._queue.slice(0, 8).map((r) => (r && (r.url || r._url || (r.req && r.req.url))) || "?") : null; } catch (e) { out.dl = "E:" + e.message; }
  try { out.inLoading = L._inLoading; } catch (e) {}
  try { out.flow = L._flowInProgress; } catch (e) {}
  // what assets are known but not yet loaded
  try { const c = L.cache || {}; const names = Object.keys(c).slice(0, 100); out.cacheSample = names; } catch (e) {}
  // the map's TileMap asset
  try { const m = window._map; const tm = m && m.getChildByName && m.getChildByName("TileMap");
    if (tm) { const comp = tm.getComponent("TiledMap") || tm.getComponent("cc.TiledMap");
      out.tilemap = comp ? { has: !!(comp._tileMapAsset || comp.tileMapAsset), keys: Object.keys(comp).slice(0, 25) } : { comp: "none", comps: (tm._components || []).map((c) => c.constructor && c.constructor.name) };
    } } catch (e) { out.tilemap = "E:" + e.message; }
  return out;
};
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const canvas = await page.$("canvas");
const cold = await page.evaluate(ST);
log("COLD tan=" + tanOf(decodePng(await canvas.screenshot())));
log("COLD loader: " + JSON.stringify({ cacheKeys: cold.cacheKeys, assets: cold.assets, cur: cold.cur, queue: cold.queue, curDetail: cold.curDetail, queueDetail: cold.queueDetail, inLoading: cold.inLoading, flow: cold.flow }));
log("COLD tilemap: " + JSON.stringify(cold.tilemap));
await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const c2 = await page.$("canvas");
const warm = await page.evaluate(ST);
log("WARM tan=" + tanOf(decodePng(await c2.screenshot())));
log("WARM loader: " + JSON.stringify({ cacheKeys: warm.cacheKeys, assets: warm.assets, cur: warm.cur, queue: warm.queue, curDetail: warm.curDetail, queueDetail: warm.queueDetail, inLoading: warm.inLoading, flow: warm.flow }));
log("WARM tilemap: " + JSON.stringify(warm.tilemap));
fs.writeFileSync(path.join(OUT, "loader-state.json"), JSON.stringify({ cold, warm }, null, 1));
await browser.close();
