// Where does the AirShip live, and why is it absent on a cold load?
// Component class names are minified, so components are looked up by their
// Cocos component NAMES ("AirShip", "QiQi", "sp.Skeleton").
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = process.argv[2] || "26117711";
const LEVEL = Number(process.argv[3] || 112);
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "125-ship-where", GAME + "-L" + LEVEL);
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "137" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "where", grade: 4, language: "python" }) });
const rb = await reg.json();
const rawCookie = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = rawCookie.join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;

const DUMP = () => {
  const cc = window.cc;
  const res = { inGame: !!window._inGame, airships: [], qiQi: [], skeletons: [], spriteNodes: 0, nodeTotal: 0, mapChildren: null, mapNames: [] };
  const sc = cc.director.getScene();
  const visit = (n, p) => {
    res.nodeTotal++;
    const path2 = p + "/" + n.name;
    const sp = n.getComponent && n.getComponent(cc.Sprite);
    if (sp && sp.spriteFrame) res.spriteNodes++;
    const as = n.getComponent && n.getComponent("AirShip");
    if (as) {
      const sk = n.getComponent("sp.Skeleton");
      let anim = null, tex = -1, skelName = null, skelChildren = -1;
      try { const cur = sk && sk.getCurrent(0); anim = cur ? (cur.animation && cur.animation.name) : null; } catch (e) { anim = "ERR:" + e.message; }
      try { tex = sk && sk.skeletonData && sk.skeletonData.textures ? sk.skeletonData.textures.length : -1; } catch (e) {}
      try { skelName = sk && sk.skeletonData ? sk.skeletonData.name : null; } catch (e) {}
      try { skelChildren = sk && sk.node ? sk.node.children.length : -1; } catch (e) {}
      res.airships.push({ path: path2, active: n.active, inHier: n.activeInHierarchy, visible: n.visible, op: n.opacity, pos: [n.x, n.y], scale: [n.scaleX, n.scaleY], hasSkeleton: !!sk, anim, tex, skelName, skelChildren, enabled: sk ? sk.enabled : null });
    }
    const qq = n.getComponent && n.getComponent("QiQi");
    if (qq) res.qiQi.push({ path: path2, active: n.active, inHier: n.activeInHierarchy, visible: n.visible, op: n.opacity, pos: [n.x, n.y] });
    const sk2 = n.getComponent && n.getComponent("sp.Skeleton");
    if (sk2 && !as) {
      let anim = null; try { const cur = sk2.getCurrent(0); anim = cur ? (cur.animation && cur.animation.name) : null; } catch (e) { anim = "ERR:" + e.message; }
      res.skeletons.push({ path: path2, anim, skelName: sk2.skeletonData ? sk2.skeletonData.name : null, inHier: n.activeInHierarchy, op: n.opacity });
    }
    for (const ch of n.children) visit(ch, path2);
  };
  if (sc) visit(sc, sc.name);
  const m = window._map;
  if (m) { res.mapChildren = m.children ? m.children.length : null; res.mapNames = (m.children || []).map((c) => c.name); }
  return res;
};

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
const off = [];
page.on("response", (r) => { if (!/^http:\/\/127\.0\.0\.1:8081/.test(r.url())) off.push(r.status() + " " + r.url()); });

await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const cold = await page.evaluate(DUMP);
fs.writeFileSync(path.join(OUT, "cold.json"), JSON.stringify(cold, null, 1));
let c = await page.$("canvas");
fs.writeFileSync(path.join(OUT, "cold.png"), await c.screenshot());
log("COLD airships=" + cold.airships.length + " qiQi=" + cold.qiQi.length + " skels=" + cold.skeletons.length + " spriteNodes=" + cold.spriteNodes + " mapChildren=" + cold.mapChildren);
log("COLD airships: " + JSON.stringify(cold.airships));
log("COLD other skels: " + JSON.stringify(cold.skeletons));

await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const warm = await page.evaluate(DUMP);
fs.writeFileSync(path.join(OUT, "warm.json"), JSON.stringify(warm, null, 1));
c = await page.$("canvas");
fs.writeFileSync(path.join(OUT, "warm.png"), await c.screenshot());
log("WARM airships=" + warm.airships.length + " qiQi=" + warm.qiQi.length + " skels=" + warm.skeletons.length + " spriteNodes=" + warm.spriteNodes + " mapChildren=" + warm.mapChildren);
log("WARM airships: " + JSON.stringify(warm.airships));
log("WARM other skels: " + JSON.stringify(warm.skeletons));
log("OFFLOCAL: " + JSON.stringify(off.slice(0, 10)));
await browser.close();
