// Compare the Spine asset readiness (atlas texture loaded?) between the hung
// cold load and the working reload.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "spine");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
function tanOf(img) { let t = 0; for (let i = 0; i < img.width * img.height; i++) { const j = i * 4; const r = img.data[j], g = img.data[j+1], b = img.data[j+2]; if (r > 195 && g > 150 && g < 225 && b > 90 && b < 190) t++; } return t; }
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "sp", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const ST = () => {
  const cc = window.cc; const out = { spines: [], loader: {}, tiled: [], spriteCount: 0, sprited: 0 };
  const m = window._map;
  if (m) (function walk(n) { for (const c of n.children) {
    const sk = c.getComponent && c.getComponent("sp.Skeleton");
    if (sk) { const r = { node: c.name, anim: null, tex: -1, texReady: false, texSize: null, skelName: null, slots: -1, skelChildren: -1, enabled: sk.enabled, cacheId: null };
      try { const cur = sk.getCurrent(0); r.anim = cur ? (cur.animation && cur.animation.name) : null; } catch (e) { r.anim = "E:" + e.message; }
      try { r.skelName = sk.skeletonData ? sk.skeletonData.name : null; } catch (e) {}
      try { const ts = sk.skeletonData && sk.skeletonData.textures; r.tex = ts ? ts.length : -1;
        if (ts && ts.length) { const t = ts[0]; const el = t.getElement ? t.getElement() : null; r.texReady = !!(el && el.width > 0); r.texSize = el ? el.width + "x" + el.height : null; r.cacheId = t._nativeAsset ? String(t._nativeAsset).slice(0, 40) : null; } } catch (e) { r.tex = "E:" + e.message; }
      try { r.slots = sk.skeleton ? sk.skeleton.slots.length : -1; } catch (e) {}
      try { r.skelChildren = sk.node ? sk.node.children.length : -1; } catch (e) {}
      out.spines.push(r); }
    const tm = c.getComponent && (c.getComponent("TiledMap") || c.getComponent("cc.TiledMap") || c.getComponent("MapComponent") || c.getComponent("TileMap"));
    if (tm) { const r = { node: c.name, comp: tm.constructor ? tm.constructor.name : "?", hasAsset: !!(tm._tileMapAsset || tm.tileMapAsset), layers: -1, renderNode: !!tm._renderNode, sgNode: !!tm._sgNode, enabled: tm.enabled };
      try { r.layers = tm._tileMapAsset && tm._tileMapAsset.getLayers ? tm._tileMapAsset.getLayers().length : -1; } catch (e) {}
      out.tiled.push(r); }
    const sp = c.getComponent && c.getComponent(cc.Sprite);
    if (sp) { out.spriteCount++; if (sp.spriteFrame) out.sprited++; }
    walk(c); } })(m);
  try { out.loader = { assets: cc.loader.getCacheCount ? cc.loader.getCacheCount() : null, downloading: cc.loader._downloading ? cc.loader._downloading.length : null, inLoading: cc.loader._inLoading, flowInProgress: cc.loader._flowInProgress }; } catch (e) { out.loader = { err: e.message }; }
  return out;
};
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
const reqs = [];
page.on("response", (r) => reqs.push({ u: r.url(), s: r.status() }));
page.on("requestfailed", (r) => reqs.push({ u: r.url(), s: "FAILED:" + (r.failure() ? r.failure().errorText : "") }));
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(11000);
const canvas = await page.$("canvas");
const cold = await page.evaluate(ST);
log("COLD tan=" + tanOf(decodePng(await canvas.screenshot())));
log("COLD spines: " + JSON.stringify(cold.spines.slice(0, 4)));
log("COLD tiled: " + JSON.stringify(cold.tiled));
log("COLD loader: " + JSON.stringify(cold.loader) + " sprites " + cold.sprited + "/" + cold.spriteCount);
const coldReqs = reqs.length;
await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(11000);
const warm = await page.evaluate(ST);
log("WARM tan=" + tanOf(decodePng(await canvas.screenshot())));
log("WARM spines: " + JSON.stringify(warm.spines.slice(0, 4)));
log("WARM tiled: " + JSON.stringify(warm.tiled));
log("WARM loader: " + JSON.stringify(warm.loader) + " sprites " + warm.sprited + "/" + warm.spriteCount);
log("reqs cold=" + coldReqs + " warm=" + reqs.length);
const bad = reqs.filter((r) => r.s !== 200 && r.s !== 304);
log("non-200: " + JSON.stringify(bad.slice(0, 12)));
fs.writeFileSync(path.join(OUT, "cold.json"), JSON.stringify(cold, null, 1));
fs.writeFileSync(path.join(OUT, "warm.json"), JSON.stringify(warm, null, 1));
await browser.close();
