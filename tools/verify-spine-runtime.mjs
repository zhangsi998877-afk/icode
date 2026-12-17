// Runtime proof for the Spine airship: does the running IDE actually resolve the
// .atlas descriptor, and does removing it make the ship vanish?
//
// Every network response is watched while a level loads, so a dropped Cocos
// descriptor shows up as a 404 instead of silently rendering nothing. The scene
// graph is then walked for AirShip components and their sp.Skeleton children and
// the real skeleton state (textures / atlas regions) is read out, which is what
// separates "the node exists" from "the ship is actually drawn".
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117711";
const LEVEL = Number(process.argv[3] || 112);
const TAG = process.argv[4] || "run";
const OUT = "evidence/111-spine-runtime";
fs.mkdirSync(OUT, { recursive: true });

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME,
})).json()).data;
const phone = "137" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "spine", grade: 4, language: "python" }),
});
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);

const net = { requests: 0, failures: [], atlas: [], notFound: [] };
page.on("request", (r) => {
  net.requests++;
  const u = r.url();
  if (/\.(atlas|mp3)$/.test(u)) net.atlas.push(u.replace(/^https?:\/\/[^/]+/, ""));
});
page.on("response", (r) => {
  const u = r.url();
  if (r.status() >= 400) net.notFound.push({ status: r.status(), url: u.replace(/^https?:\/\/[^/]+/, "") });
});
page.on("requestfailed", (r) => {
  net.failures.push({ url: r.url().replace(/^https?:\/\/[^/]+/, ""), err: (r.failure() || {}).errorText });
});

await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(6000);

const dump = await page.evaluate(() => {
  const out = { ships: [], spineNodes: 0, spineWithTextures: 0, hasMap: !!window._map, rootName: (window._map || cc.director.getScene() || {}).name };
  const seen = new Set();
  (function walk(n) {
    if (seen.has(n._id)) return;
    seen.add(n._id);
    const comps = n._components || [];
    for (const c of comps) {
      let cname = (c.__scriptAsset && c.__scriptAsset._name) || (c.constructor && c.constructor.name) || "";
      if (!cname && n.getComponent) { try { const a = n.getComponent("AirShip"); if (a) cname = "AirShip"; } catch (e) {} }
      if (/AirShip/i.test(cname)) {
        const ship = { node: n.name, comp: cname, active: n.active, pos: { x: n.position.x, y: n.position.y }, skeletons: [] };
        (function sub(m) {
          for (const k of m._components || []) {
            const kn = (k.__scriptAsset && k.__scriptAsset._name) || (k.constructor && k.constructor.name) || "";
            if (!/Skeleton|Spine/i.test(kn) && !k.skeleton) continue;
            const sk = k.skeleton;
            let textures = 0, regions = 0, bones = 0;
            try { textures = sk && sk.textures ? sk.textures.length : 0; } catch (e) {}
            try {
              const atlas = k.skeleton && k.skeleton.textureAtlas;
              if (atlas && atlas.regions) { regions = atlas.regions.length; for (const r of atlas.regions) regions += 1; }
            } catch (e) {}
            try { bones = sk && sk.bones ? sk.bones.length : 0; } catch (e) {}
            ship.skeletons.push({
              comp: kn, node: m.name, nodeActive: m.active, opacity: m.opacity, scaleX: m.scaleX,
              hasSkeleton: !!sk, textures, bones, atlasRegions: regions,
              animation: (() => { try { return sk && sk.animation ? sk.animation : null; } catch (e) { return null; } })(),
            });
          }
          for (const ch of m.children || []) sub(ch);
        })(n);
        out.ships.push(ship);
      }
      if (c.skeleton) {
        out.spineNodes++;
        let textures = 0;
        try { textures = c.skeleton.textures ? c.skeleton.textures.length : 0; } catch (e) {}
        if (textures > 0) out.spineWithTextures++;
      }
    }
    for (const ch of n.children || []) walk(ch);
  })(window._map || cc.director.getScene());
  return out;
});

const canvas = await page.$("canvas");
const shot = canvas ? await canvas.screenshot() : null;
if (shot) fs.writeFileSync(path.join(OUT, `${TAG}-${GAME}-L${LEVEL}.png`), shot);
await browser.close();

const shipPixelsUnknown = dump.ships.map((s) => ({
  node: s.node, skeletons: s.skeletons.length,
  textured: s.skeletons.filter((k) => k.textures > 0).length,
  regions: s.skeletons.reduce((a, k) => a + k.atlasRegions, 0),
  bones: s.skeletons.reduce((a, k) => a + k.bones, 0),
}));
const report = {
  generatedAt: new Date().toISOString(), gameId: GAME, level: LEVEL, tag: TAG,
  network: {
    requests: net.requests,
    atlasRequests: [...new Set(net.atlas)],
    httpErrors: net.notFound,
    requestFailures: net.failures,
  },
  scene: dump, shipPixelsUnknown, screenshot: shot ? `${TAG}-${GAME}-L${LEVEL}.png` : null,
};
fs.writeFileSync(path.join(OUT, `${TAG}-${GAME}-L${LEVEL}.json`), JSON.stringify(report, null, 1));
console.log(`[${TAG}] ${GAME} L${LEVEL}`);
console.log("  requests:", net.requests, "| http errors:", net.notFound.length, "| request failures:", net.failures.length);
for (const e of net.notFound.slice(0, 8)) console.log("   HTTP", e.status, e.url);
for (const e of net.failures.slice(0, 8)) console.log("   FAIL", e.err, e.url);
console.log("  atlas requests:", JSON.stringify([...new Set(net.atlas)]));
console.log("  spine nodes:", dump.spineNodes, "with textures:", dump.spineWithTextures);
console.log("  ships:", JSON.stringify(shipPixelsUnknown));


