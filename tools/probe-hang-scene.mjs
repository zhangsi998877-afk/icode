// Compare the scene graph of the HUNG first load with the WORKING reload.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "scene");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "sc", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const DUMP = () => {
  const cc = window.cc; const out = { roots: [], scenes: [], tree: [], cam: null };
  try { const sc = cc.director.getScene();
    for (const c of sc.children) out.roots.push({ name: c.name, active: c.active, inHier: c.activeInHierarchy, visible: c.visible, op: c.opacity, x: c.x, y: c.y, scale: c.scaleX, z: c.zIndex, children: c.children.length });
    (function walk(n, p, d) { if (d > 6) return;
      const rec = { p: p + "/" + n.name, act: n.active, vis: n.visible, op: n.opacity, x: Math.round(n.x), y: Math.round(n.y), sx: n.scaleX, ch: n.children.length };
      const sk = n.getComponent && n.getComponent("sp.Skeleton");
      if (sk) { let a = null; try { const cur = sk.getCurrent(0); a = cur ? (cur.animation && cur.animation.name) : null; } catch (e) { a = "E"; } rec.sk = a; }
      const sp = n.getComponent && n.getComponent(cc.Sprite);
      if (sp) rec.sprite = sp.spriteFrame ? sp.spriteFrame.name : null;
      out.tree.push(rec);
      for (const c of n.children) walk(c, p + "/" + n.name, d + 1); })(sc, sc.name, 0);
    const cam = cc.Camera.main;
    if (cam) { const n = cam.node; out.cam = { node: n.name, x: n.x, y: n.y, scale: n.scaleX, zoom: cam.zoom, inHier: n.activeInHierarchy }; }
  } catch (e) { out.err = e.message; }
  try { out.scenes = (cc.game._sceneInfos || []).map((s) => s.name); } catch (e) {}
  return out;
};
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(11000);
const cold = await page.evaluate(DUMP);
fs.writeFileSync(path.join(OUT, "cold-scene.json"), JSON.stringify(cold, null, 1));
await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(11000);
const warm = await page.evaluate(DUMP);
fs.writeFileSync(path.join(OUT, "warm-scene.json"), JSON.stringify(warm, null, 1));
const key = (o) => o.tree.map((t) => t.p + "|" + t.act + "|" + t.vis + "|" + t.op + "|" + t.x + "," + t.y + "|" + t.sx + "|" + (t.sprite || t.sk || "")).join("\n");
const a = key(cold), b = key(warm);
const la = a.split("\n"), lb = b.split("\n");
const diffs = [];
for (let i = 0; i < Math.max(la.length, lb.length); i++) if (la[i] !== lb[i]) diffs.push("COLD: " + la[i] + "\nWARM: " + lb[i]);
log("cold nodes=" + la.length + " warm nodes=" + lb.length + " diffs=" + diffs.length);
log("COLD roots: " + JSON.stringify(cold.roots));
log("WARM roots: " + JSON.stringify(warm.roots));
log("COLD cam: " + JSON.stringify(cold.cam) + " scenes=" + JSON.stringify(cold.scenes));
log("WARM cam: " + JSON.stringify(warm.cam) + " scenes=" + JSON.stringify(warm.scenes));
log("DIFFS:\n" + diffs.slice(0, 25).join("\n"));
await browser.close();
