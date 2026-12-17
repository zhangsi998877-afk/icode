// Probe: what does the running IDE actually know about the Dev's tile position,
// the walkable layers and the ship? Used to build the engine-authoritative
// "is the Dev standing on something" check.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";

const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117711";
const LEVEL = Number(process.argv[3] || 112);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, {
  method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME,
})).json()).data;
const phone = "136" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "probe", grade: 4, language: "python" }),
});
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
await page.waitForTimeout(2500);

const dump = await page.evaluate(() => {
  const m = window._map;
  const out = { hasMap: !!m };
  if (!m) return out;
  out.mapKeys = Object.keys(m).filter((k) => typeof m[k] !== "function").slice(0, 60);
  out.mapHasTiledMap = !!m.tiledMap;
  if (m.tiledMap) {
    const size = m.tiledMap.getMapSize();
    out.mapSize = { w: size.width, h: size.height };
    out.layers = m.tiledMap.getLayers().map((l) => l.getLayerName());
  }
  const found = { dev: null, ships: [] };
  (function walk(n) {
    for (const c of n.children) {
      if (c.getComponent) {
        const q = c.getComponent("QiQi");
        if (q && !found.dev) found.dev = { node: c.name, comp: q };
        const a = c.getComponent("AirShip");
        if (a) found.ships.push({ node: c.name, comp: a });
      }
      walk(c);
    }
  })(m);
  if (found.dev) {
    const q = found.dev.comp;
    out.devProps = Object.keys(q).filter((k) => typeof q[k] !== "function").slice(0, 60);
    out.devPos = { x: q.curPosX, y: q.curPosY, nodePos: q.node.position, nodeAnchor: q.node.anchorPoint };
    const dn = q.node;
    out.devNode = {
      name: dn.name,
      children: (dn.children || []).map((c) => ({ name: c.name, comps: (c._components || []).map((x) => (x.constructor && x.constructor.name) + (x.node ? "" : "")) })),
      comps: (dn._components || []).map((c) => (c.constructor && c.constructor.name) || "?"),
      parent: dn.parent && dn.parent.name,
      parentChain: (function () { const p = []; let n = dn; while (n) { p.push(n.name); n = n.parent; } return p; })(),
    };
  }
  out.shipCount = found.ships.length;
  if (found.ships.length) {
    const a = found.ships[0].comp;
    out.shipProps = Object.keys(a).filter((k) => typeof a[k] !== "function").slice(0, 40);
    out.shipPos = { x: a.curPosX, y: a.curPosY, nodePos: a.node.position };
  }
  try {
    const d = window.Global && window.Global.Data;
    if (d) {
      out.globalDataProps = Object.keys(d).filter((k) => typeof d[k] !== "function").slice(0, 40);
      if (typeof d.getCurPos === "function") out.getCurPos = d.getCurPos();
    }
  } catch (e) { out.globalErr = String(e); }
  // scene tree
  const tree = [];
  (function walk(n, d) {
    if (d > 4) return;
    tree.push("  ".repeat(d) + n.name + " [" + (n._components || []).map((c) => c.__scriptAsset && c.__scriptAsset._name).filter(Boolean).join(",") + "]");
    for (const c of n.children) walk(c, d + 1);
  })(cc.director.getScene(), 0);
  out.tree = tree.slice(0, 60);
  // the MapComponent
  const comps = (m._components || []).map((c) => ({ name: c.__scriptAsset && c.__scriptAsset._name, keys: Object.keys(c).filter((k) => typeof c[k] !== "function").slice(0, 40) }));
  out.mapComponents = comps;
  const mapComp = (m._components || []).find((c) => c.tiledMap);
  if (mapComp) {
    out.mapCompKeys = Object.keys(mapComp).filter((k) => typeof mapComp[k] !== "function");
    out.tiledMapLayers = mapComp.tiledMap.getLayers().map((l) => l.getLayerName());
    out.mapSize = mapComp.tiledMap.getMapSize();
    // what draws the tile the Dev stands on?
    const kids = [];
    (function walk(n, d) {
      for (const c of n.children) {
        const comps = (c._components || []).map((x) => (x.__scriptAsset && x.__scriptAsset._name) || (x.constructor && x.constructor.name));
        kids.push({ d, name: c.name, active: c.active, comps });
        walk(c, d + 1);
      }
    })(mapComp.node, 0);
    out.mapChildren = kids.slice(0, 80);
    out.highGroundNodes = kids.filter((k) => (k.comps || []).some((x) => x && /highground/i.test(x))).map((k) => k.name);
  }
  return out;
});

console.log(JSON.stringify(dump, null, 1));
await browser.close();
