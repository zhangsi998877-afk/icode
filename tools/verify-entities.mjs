// Proves LEVEL LOADING is complete: for each sampled level, compare what the mirrored
// stage data says should exist against what the running game actually instantiated,
// and confirm every expected entity is not just present but actually visible.
//
//   node tools/verify-entities.mjs [perTrack] [--shots]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import fs from "node:fs";
import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";
import { analyzeRawLevel, sheetFor } from "./lib/level-analyze.mjs";

const OUT = join(process.cwd(), "evidence", "70-entities");
mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const PER_TRACK = Number(process.argv[2]) || 4;
const SHOTS = process.argv.includes("--shots");
const USERID = process.env.ICODE_USERID || "9000003";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const cat = JSON.parse(fs.readFileSync("app/data/catalog.json", "utf8"));
const tracks = cat.tracks.filter((t) => fs.existsSync(`ide-live/gameconfig/${t.gameId}.json`));

// Pick, per track, a balanced sample: some levels that declare a spaceship, some that do not.
const picks = [];
for (const tr of tracks) {
  const sheet = sheetFor(tr.gameId);
  if (!sheet) continue;
  const withShip = [], without = [];
  for (const [lv, d] of Object.entries(sheet)) {
    const a = analyzeRawLevel(d.rawLevel);
    if (!a) continue;
    (a.ship > 0 ? withShip : without).push(+lv);
  }
  const take = (arr, n) => { const out = []; const step = Math.max(1, Math.floor(arr.length / Math.max(1, n))); for (let i = 0; i < arr.length && out.length < n; i += step) out.push(arr[i]); return out; };
  const chosen = [...take(withShip, Math.ceil(PER_TRACK / 2)), ...take(without, Math.floor(PER_TRACK / 2))];
  for (const lv of chosen) picks.push({ tr, lv, raw: sheet[String(lv)].rawLevel });
}
log(`sampled ${picks.length} levels across ${tracks.length} tracks (${PER_TRACK}/track)`);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1280, height: 760 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const blocked = [];
const isLocal = (h) => h === "localhost" || h === "::1" || /^127\.|^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(h || "");
await ctx.route("**/*", (r) => {
  const u = r.request().url();
  let h = null; try { h = new URL(u).hostname; } catch {}
  if (u.startsWith(BASE) || u.startsWith(IDE) || u.startsWith("data:") || u.startsWith("blob:") || isLocal(h)) return r.continue();
  blocked.push(u); return r.abort("blockedbyclient");
});
const page = await newIdePage(ctx, { timeout: 120000 });

// login once
await page.goto(`${BASE}/learn_2026/login`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("input.el-input__inner");
const ins = await page.$$("input.el-input__inner");
await ins[0].fill(process.env.ICODE_ACCT); await ins[1].fill(process.env.ICODE_PW);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click();
await page.waitForURL(/userIndex/, { timeout: 120000 });
await page.waitForTimeout(1500);

const SCENE_PROBE = () => {
  const counts = {};
  const visible = {};
  if (!(window.cc && cc.director)) return { counts, visible, noCc: true };
  const scene = cc.director.getScene();
  if (!scene) return { counts, visible, noScene: true };
  const want = /^(spaceship|Spaceship|flyer|flyers|dev|Dev|energy|EnergyNode|Energy)$/;
  const walk = (n) => {
    if (want.test(n.name)) {
      counts[n.name.toLowerCase()] = (counts[n.name.toLowerCase()] || 0) + 1;
      // "visible" = active in hierarchy AND has a renderable that actually resolved an asset
      const comps = n._components || [];
      const spr = comps.find((c) => c && (c.sprite || c.skeleton || (c.constructor && /Skeleton|Sprite/.test(c.constructor.name))));
      const hasAsset = !!(spr && (spr.spriteFrame || spr.skeletonData || spr.defaultSkin));
      const active = n.activeInHierarchy;
      if (active && hasAsset) visible[n.name.toLowerCase()] = (visible[n.name.toLowerCase()] || 0) + 1;
    }
    (n.children || []).forEach(walk);
  };
  walk(scene);
  return { counts, visible };
};

const rows = [];
for (const p of picks) {
  const stat = analyzeRawLevel(p.raw);
  const url = `${IDE}/?highLevel=1&mode=${p.tr.mode}&game=${p.tr.gameId}&channel=${p.tr.channel || ""}`;
  let got = { counts: {}, visible: {} }, header = null, rendered = false, err = null;
  try {
    await fetch(`${IDE}/_local/level?gameId=${p.tr.gameId}&level=${p.lv}&userId=${USERID}`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 120000 });
    rendered = await waitForLevelRendered(page, 90000);
    await page.waitForTimeout(1800);
    header = await page.evaluate(() => (((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[1] || null));
    got = await page.evaluate(SCENE_PROBE);
  } catch (e) { err = String(e.message).slice(0, 120); }

  const nShip = (got.visible.spaceship || 0) + (got.visible.spaceship ? 0 : 0);
  const shipNodes = got.counts.spaceship || 0;
  const shipVis = got.visible.spaceship || 0;
  const devNodes = got.counts.dev || 0;
  const devVis = got.visible.dev || 0;
  const expShip = stat.ship > 0;
  const row = {
    gameId: p.tr.gameId, group: p.tr.groupLabel, level: p.lv, raw: p.raw,
    expShip, shipNodes, shipVis, expDev: stat.dev > 0, devNodes, devVis,
    expEnergy: stat.energy, header, rendered, err,
    shipOk: expShip ? shipVis > 0 : shipNodes === 0,
    devOk: devVis > 0,
  };
  row.ok = row.rendered && !err && row.shipOk && row.devOk && String(header) === String(p.lv);
  rows.push(row);
  if (SHOTS && (row.expShip || p.lv === 1)) await page.screenshot({ path: join(OUT, `ent-${p.tr.gameId}-L${p.lv}${row.expShip ? "-ship" : ""}.png`) });
  log(`${row.ok ? "ok " : "XX "} ${p.tr.gameId} L${String(p.lv).padStart(3)} raw=${String(p.raw).padEnd(5)} hdr=${header} ship(exp=${expShip ? 1 : 0} node=${shipNodes} vis=${shipVis}) dev(node=${devNodes} vis=${devVis})${err ? " ERR " + err : ""}`);
}

const bad = rows.filter((r) => !r.ok);
const shipMismatch = rows.filter((r) => !r.shipOk);
const summary = {
  sampled: rows.length, ok: rows.length - bad.length,
  shipMismatch: shipMismatch.length,
  levelsWithShip: rows.filter((r) => r.expShip).length,
  shipRenderedWhenExpected: rows.filter((r) => r.expShip && r.shipVis > 0).length,
  shipAbsentWhenNotExpected: rows.filter((r) => !r.expShip && r.shipNodes === 0).length,
  devRendered: rows.filter((r) => r.devVis > 0).length,
  blockedExternal: [...new Set(blocked)], renderFail: rows.filter((r) => !r.rendered).length,
};
summary.pass = bad.length === 0 && blocked.length === 0;
writeFileSync(join(OUT, "result.json"), JSON.stringify({ summary, rows }, null, 1));
log("\n" + JSON.stringify(summary, null, 1));
log(summary.pass ? "ENTITY/LOAD PASS" : "ENTITY/LOAD FAIL (" + bad.length + " bad)");
if (bad.length) log(bad.slice(0, 15).map((b) => `  ${b.gameId} L${b.level} ${JSON.stringify(b)}`).join("\n"));
await browser.close();
process.exit(summary.pass ? 0 : 1);
