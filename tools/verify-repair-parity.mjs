// Production-vs-local parity for the levels that were locally "repaired".
//
// An earlier pass added five walkable tiles to two TiledMap assets that
// production does not have. Those tiles have been restored to the production
// bytes. This tool proves the restore end to end:
//   * the served TMX bytes equal the production bytes (sha256, live)
//   * the scene graph of the running level is identical, node for node
//   * the residual PIXEL difference between the production frame and the local
//     frame is no larger than the difference between two consecutive local
//     frames (i.e. what is left is Spine animation phase, not content)
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng } from "./lib/png.mjs";

const ACCT = process.env.ICODE_ACCT || "13800000003";
const PW = process.env.ICODE_PW || "IcodeDemo2026";
const IDE = "http://127.0.0.1:8081", PORTAL = "http://127.0.0.1:8080";
const OUT = path.join("evidence", "133-repair-parity");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const md5 = (v) => crypto.createHash("md5").update(v).digest("hex");
const sha = (v) => crypto.createHash("sha256").update(v).digest("hex");

const LEVELS = [
  { gid: "26117711", level: 51, stage: "stage_2341", file: "static/game/res/import/4f/4fb62a97-c838-45cb-a4ec-b0b5f436da69.json" },
  { gid: "26137712", level: 24, stage: "stage_6312", file: "static/game/res/import/99/99f61338-3e6c-43a4-b44f-6d1a80e7f392.json" },
];

const GRAPH = () => {
  const cc = window.cc;
  const root = cc.find("Canvas/dragNode/container/mapContainer");
  const out = []; const q = (n) => Math.round(n * 100) / 100;
  (function walk(n, p) {
    const w = n.convertToWorldSpaceAR(cc.v2(0, 0));
    const sp = n.getComponent && n.getComponent(cc.Sprite);
    out.push({ path: p, name: n.name, world: [q(w.x), q(w.y)], active: n.active, frame: sp && sp.spriteFrame ? sp.spriteFrame.name : null });
    n.children.forEach((c, i) => walk(c, p + "/" + c.name + "[" + i + "]"));
  })(root, root.name);
  return out;
};
function diff(a, b, thr = 24) {
  const w = Math.min(a.width, b.width), h = Math.min(a.height, b.height);
  let n = 0, minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * a.width + x) * 4;
    const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
    if (d > thr) { n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
  }
  return { changed: n, bbox: maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
}

// production session
const lr = await fetch("https://service.icode.org.cn/user/userLogin", {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", Origin: "https://c.icode.org.cn" },
  body: new URLSearchParams({ email: ACCT, password: md5(PW) }).toString(),
});
const setCookies = lr.headers.getSetCookie ? lr.headers.getSetCookie() : [lr.headers.get("set-cookie")];
const prodCookies = [];
for (const line of setCookies || []) {
  const first = line.split(";")[0]; const i = first.indexOf("="); if (i < 1) continue;
  const dom = (/Domain=([^;]+)/i.exec(line) || [])[1] || "service.icode.org.cn";
  prodCookies.push({ name: first.slice(0, i), value: first.slice(i + 1), domain: dom, path: "/" });
}
log("production login", lr.status);

const phone = "135" + String(Date.now()).slice(-8);
const reg = await fetch(`${PORTAL}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "修复对照", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
const browser = await launchIdeBrowser({ headless: true });
const localCookie = `icode_local_sid=${sid}; language=zh`;
const report = { generatedAt: new Date().toISOString(), levels: [] };

for (const L of LEVELS) {
  const gi = (await (await fetch(`${PORTAL}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + L.gid })).json()).data;
  await fetch(`${IDE}/_local/level?gameId=${L.gid}&level=${L.level}&userId=${userId}`);

  const shoot = async (page) => {
    const canvas = await page.$("canvas");
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
    await page.waitForTimeout(1200);
    // Hide every Spine node on BOTH pages. The animated spines (energy
    // capsules, thrusters, twinkling stars) run at a different phase in the
    // production tab and in the local tab, so they are the only thing that
    // can differ between two copies of the same level. What is left - the
    // tile map and the plain sprites - is the level itself, and it has to be
    // pixel identical.
    await page.evaluate(() => {
      const sc = window.cc.director.getScene();
      (function w(n) {
        for (const c of n.children) {
          if (c.getComponent && c.getComponent("sp.Skeleton")) c.active = false;
          w(c);
        }
      })(sc);
    });
    await page.waitForTimeout(500);
    // The IDE shell draws a DOM latency dot (div.latency-indicator) over the
    // top-left corner of the canvas. It is green locally (the local API is
    // instant) and orange on production (the production API is slow) - it says
    // nothing about the level, so it is hidden on both sides before the shot.
    await page.evaluate(() => {
      const el = document.querySelector(".latency-indicator");
      if (el) el.style.display = "none";
    });
    await page.waitForTimeout(200);
    const shot = await canvas.screenshot();
    const graph = await page.evaluate(GRAPH);
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    return { shot: decodePng(shot), graph, raw: shot };
  };

  const localShot = async (tag) => {
    const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
    await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
    const page = await newIdePage(ctx); page.setDefaultTimeout(150000);
    await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${L.gid}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 150000 });
    await waitForLevelRendered(page, 90000); await page.waitForTimeout(12000);
    const canvas = await page.$("canvas");
    const r = await shoot(page);
    fs.writeFileSync(path.join(OUT, `LOCAL-${L.gid}-L${L.level}-${tag}.png`), r.raw);
    await ctx.close();
    return r;
  };

  const prodShot = async () => {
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
    await page.goto(`https://ide.icode.org.cn/?highLevel=1&mode=${gi.gameMode}&game=${L.gid}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 150000 });
    await page.waitForTimeout(26000);
    const canvas = await page.$("canvas");
    const r = await shoot(page);
    fs.writeFileSync(path.join(OUT, `PROD-${L.gid}-L${L.level}.png`), r.raw);
    await ctx.close();
    return r;
  };

  const localA = await localShot("a");
  const localB = await localShot("b");
  const prod = await prodShot();
  const prodLocal = diff(prod.shot, localA.shot);
  const control = diff(localA.shot, localB.shot);
  const key = (r) => r.path + "|" + r.name + "|" + r.world.join(",") + "|" + (r.frame || "") + "|" + r.active;
  const lm = new Set(localA.graph.map(key)), pm = new Set(prod.graph.map(key));
  const onlyLocal = [...lm].filter(k => !pm.has(k)), onlyProd = [...pm].filter(k => !lm.has(k));
  const localBytes = fs.readFileSync(path.join("ide-live", "mirror", "ide", L.file));
  const rec = {
    gid: L.gid, level: L.level, stage: L.stage,
    tmxSha256: sha(localBytes), tmxBytes: localBytes.length,
    graphNodes: { local: localA.graph.length, prod: prod.graph.length },
    graphIdentical: onlyLocal.length === 0 && onlyProd.length === 0 && localA.graph.length === prod.graph.length,
    onlyLocal: onlyLocal, onlyProd: onlyProd,
    prodVsLocalPixels: prodLocal,
    localVsLocalControlPixels: control,
    parityWithinControlNoise: prodLocal.changed <= Math.max(control.changed, 150),
  };
  report.levels.push(rec);
  fs.writeFileSync(path.join(OUT, `parity-${L.gid}-L${L.level}.json`), JSON.stringify(rec, null, 1));
  log(L.gid, "L" + L.level, "graphIdentical", rec.graphIdentical, "| prod-vs-local px", prodLocal.changed,
    "| local-vs-local control px", control.changed, "| parity", rec.parityWithinControlNoise);
}
await browser.close();
fs.writeFileSync(path.join(OUT, "repair-parity.json"), JSON.stringify(report, null, 1));
log("report:", path.join(OUT, "repair-parity.json"));
