// Cold-load ship probe: reproduce a student's first visit to a level in a FRESH
// browser context and record (a) every network request the IDE makes and (b) the
// AirShip spine's live state over time. Answers: does the hovercraft fail to
// load, fail to animate, or simply arrive later than the student looked?
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";
import fs from "node:fs"; import path from "node:path";

const GAME = process.argv[2] || "26117711";
const LEVEL = Number(process.argv[3] || 112);
const ATTEMPTS = Number(process.argv[4] || 3);
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "124-ship-coldload", GAME + "-L" + LEVEL);
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "136" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "coldload", grade: 4, language: "python" }) });
const regBody = await reg.json();
if (!regBody || !regBody.data) { console.error("REGISTER FAILED", reg.status, JSON.stringify(regBody).slice(0, 400)); process.exit(1); }
const rawCookie = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = rawCookie.join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = regBody.data.userId;
log("user", userId, "game", GAME, "mode", gi.gameMode);

const browser = await launchIdeBrowser({ headless: true });
const results = [];

for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx);
  const reqs = [];
  const local = (u) => /^http:\/\/127\.0\.0\.1:8081/.test(u);
  page.on("response", (r) => {
    const rec = { url: r.url(), status: r.status(), type: r.request().resourceType() };
    if (r.status() >= 400) rec.failed = true;
    if (!local(r.url())) rec.OFFLOCAL = true;
    reqs.push(rec);
  });
  page.on("requestfailed", (r) => reqs.push({ url: r.url(), status: 0, failed: true, OFFLOCAL: !local(r.url()), err: r.failure() ? r.failure().errorText : "" }));

  await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + userId);
  const t0 = Date.now();
  await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
  const rendered = await waitForLevelRendered(page, 90000);
  log("attempt " + attempt + ": dom rendered=" + rendered + " in " + (Date.now() - t0) + "ms");

  const timeline = [];
  let shipSeen = null;
  for (let i = 0; i < 60; i++) {
    const st = await page.evaluate(() => {
      const cc = window.cc;
      const out = { inGame: !!window._inGame, map: !!window._map, ships: [], dev: null, sprites: 0 };
      const m = window._map;
      if (m && m.node) {
        (function walk(n) {
          for (const c of n.children) {
            const sp = c.getComponent && c.getComponent(cc.Sprite);
            if (sp && sp.spriteFrame) out.sprites++;
            const as = c.getComponent && c.getComponent("AirShip");
            if (as) {
              const sk = c.getComponent("sp.Skeleton");
              let anim = null, texReady = false, skelNodes = -1;
              try { const cur = sk && sk.getCurrent(0); anim = cur ? (cur.animation && cur.animation.name) : null; } catch (e) { anim = "ERR:" + e.message; }
              try { skelNodes = sk && sk.node && sk.node.children ? sk.node.children.length : -1; } catch (e) {}
              try { texReady = !!(sk && sk.skeletonData && sk.skeletonData.textures && sk.skeletonData.textures.length); } catch (e) {}
              out.ships.push({ name: c.name, active: c.active, inHier: c.activeInHierarchy, hasSkeleton: !!sk, skelData: !!(sk && sk.skeletonData), skelName: sk && sk.skeletonData ? sk.skeletonData.name : null, anim, texReady, skelNodes, op: c.opacity });
            }
            const qq = c.getComponent && c.getComponent("QiQi");
            if (qq) out.dev = { name: c.name, active: c.active, inHier: c.activeInHierarchy };
            walk(c);
          }
        })(m.node);
      }
      return out;
    });
    let cov = null;
    try {
      const canvas = await page.$("canvas");
      const img = decodePng(await canvas.screenshot());
      const cnt = new Map();
      for (let i2 = 0; i2 < img.width * img.height; i2++) { const j = i2 * 4; const k = (img.data[j] >> 3) + "," + (img.data[j + 1] >> 3) + "," + (img.data[j + 2] >> 3); cnt.set(k, (cnt.get(k) || 0) + 1); }
      let top = 0; for (const v of cnt.values()) if (v > top) top = v;
      cov = +(1 - top / (img.width * img.height)).toFixed(4);
    } catch (e) { cov = "ERR"; }
    timeline.push({ t: Date.now() - t0, cov, inGame: st.inGame, sprites: st.sprites, ships: st.ships, dev: st.dev });
    const live = st.ships.find((s) => s.active && s.inHier && s.anim);
    if (live && !shipSeen) shipSeen = { t: Date.now() - t0, anim: live.anim, skelName: live.skelName };
    if (i === 8) { const c2 = await page.$("canvas"); fs.writeFileSync(path.join(OUT, "A" + attempt + "-t8.png"), await c2.screenshot()); }
    if (i === 59) { const c2 = await page.$("canvas"); fs.writeFileSync(path.join(OUT, "A" + attempt + "-t59.png"), await c2.screenshot()); }
    if (live && i > 12) break;
    await page.waitForTimeout(700);
  }
  const off = reqs.filter((r) => r.OFFLOCAL);
  const failed = reqs.filter((r) => r.failed);
  const logs = await page.evaluate(() => (window.__logbuf || []).slice(-40));
  results.push({ attempt, rendered, shipSeen, offLocal: off, failed: failed.slice(0, 30), failedCount: failed.length, reqCount: reqs.length, timeline, logs });
  log("attempt " + attempt + ": shipSeen=" + JSON.stringify(shipSeen) + " reqs=" + reqs.length + " offLocal=" + off.length + " failed=" + failed.length);
  if (off.length) log("  OFF-LOCAL:\n   " + off.slice(0, 8).map((r) => r.status + " " + r.url).join("\n   "));
  if (failed.length) log("  FAILED:\n   " + failed.slice(0, 10).map((r) => r.status + " " + r.url).join("\n   "));
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(OUT, "coldload.json"), JSON.stringify({ gameId: GAME, level: LEVEL, results }, null, 1));
log("saved " + path.join(OUT, "coldload.json"));
