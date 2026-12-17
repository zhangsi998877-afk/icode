// Renders real levels for EVERY track in the training catalog (all 41 games, all 组别)
// in the local IDE mirror and proves each maze actually builds offline.
// For each track it enters the first and the last level through the IDE's own
// enterStage() path (via the _local pointer), then asserts:
//   * window._inGame === true  (only set inside loadTileMap's success callback)
//   * header shows "N / <total>"
//   * no request 4xx and ZERO non-local (external) requests
//
// Usage: node tools/verify-catalog-tracks.mjs [--levels=first,last]
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "evidence", "70-catalog-tracks");
mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const catalog = JSON.parse(await import("node:fs").then((m) => m.readFileSync(join(ROOT, "app", "data", "catalog.json"), "utf8")));
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// Session for a real account so IDE progress/queries are per-user (as in production).
let cookie = "";
async function login() {
  const r = await fetch(`${BASE}/portal/login`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone: process.env.ICODE_ACCT || "student@local.test", password: process.env.ICODE_ACCT ? (process.env.ICODE_PW || "123456") : "123456" }),
  });
  const sc = r.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  const j = await r.json();
  log("login:", j.code, "cookie?", !!cookie);
  if (!cookie) throw new Error("portal login failed: " + JSON.stringify(j));
  return j;
}
const me = await login();
const uid = me.data?.userId;

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
// share the local session cookie with the IDE origin (127.0.0.1, cookie is host-wide)
await ctx.addCookies([{ name: "icode_local_sid", value: cookie.split("=")[1], domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(180000);

const external = new Set(), http4xx = [];
page.on("request", (r) => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith(IDE) && !/^(data|blob|about|chrome|devtools):/.test(u)) external.add(u); });
page.on("response", (r) => { if (r.status() >= 400) http4xx.push(r.status() + " " + r.url().replace(IDE, "").replace(BASE, "")); });

const setPointer = (gameId, level) =>
  fetch(`${IDE}/_local/level?gameId=${gameId}&level=${level}&userId=${encodeURIComponent(uid)}`).then((r) => r.json());

async function enterLevel(gameId, level) {
  const ptr = await setPointer(gameId, level);
  if (ptr.code !== 0) throw new Error("pointer failed " + JSON.stringify(ptr));
  // _getGameInfoAndEnterStage() does NOT re-read the saved pointer (it re-enters whatever
  // stage the engine already holds), so it silently stays on level 1 and every "last
  // level" assertion fails. The pointer is consumed at boot, so reload the IDE instead.
  await page.reload({ waitUntil: "domcontentloaded", timeout: 180000 });
  await waitForLevelRendered(page, 120000);
  let ok = false;
  for (let t = 0; t < 40; t++) { await page.waitForTimeout(250); const hl = await page.evaluate(() => { const m = (document.body.innerText || "").match(/(\d+)\s*\/\s*(\d+)/); return m ? Number(m[1]) : null; }); if (hl === level) { ok = true; break; } }
  let maze = false;
  for (let t = 0; t < 60; t++) { await page.waitForTimeout(250); if (await page.evaluate(() => window._inGame === true)) { maze = true; break; } }
  await page.waitForTimeout(600);
  const st = await page.evaluate(() => {
    const m = (document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/);
    const mask = document.getElementById("icode-html-loading");
    return { headerLevel: m ? Number(m[1]) : null, headerTotal: m ? Number(m[2]) : null, inGame: window._inGame === true, maskVisible: !!(mask && getComputedStyle(mask).display !== "none") };
  });
  return { ...st, pass: ok && st.inGame && st.headerLevel === level && !st.maskVisible };
}

const results = [];
let totalRenders = 0, passedRenders = 0;
// Sweep EVERY mirrored track (all 41 games / every 组别), not just the playable
// primary rows: the user requires every group and every level to be usable offline.
const sweepTracks = catalog.tracks;
for (const t of sweepTracks) {
  const samples = [t.firstLevel, t.lastLevel].filter((v, i, a) => a.indexOf(v) === i);
  const url = `${IDE}/?highLevel=1&mode=${t.mode}&game=${t.gameId}&channel=${encodeURIComponent(t.channel)}`;
  const trackExternal0 = external.size, track4xx0 = http4xx.length;
  let trackPass = true, levelRows = [];
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 });
    const rendered = await waitForLevelRendered(page, 120000);
    await page.waitForFunction(() => { const m = document.getElementById("icode-html-loading"); return (!m || getComputedStyle(m).display === "none") && window.__icodeLoader && window.__icodeLoader.percent >= 100; }, { timeout: 60000 }).catch(() => {});
    const wired = await page.evaluate(() => {
      const scene = window.cc && cc.director.getScene(); if (!scene) return false;
      const canvas = scene.getChildByName("Canvas");
      for (const c of (canvas._components || [])) if (typeof c.enterStage === "function") { window.__stageComp = c; return true; }
      return false;
    });
    if (!rendered || !wired) { trackPass = false; levelRows.push({ level: samples[0], pass: false, reason: "boot", rendered, wired }); }
    else {
      for (const lv of samples) {
        const r = await enterLevel(t.gameId, lv);
        levelRows.push({ level: lv, ...r }); totalRenders++; if (r.pass) passedRenders++;
        if (!r.pass) trackPass = false;
      }
    }
  } catch (e) { trackPass = false; levelRows.push({ error: String(e.message).slice(0, 160) }); }
  const ext = [...external].slice(trackExternal0), f4 = http4xx.slice(track4xx0);
  if (ext.length || f4.length) trackPass = false;
  results.push({ gameId: t.gameId, mode: t.mode, channel: t.channel, aliasName: t.aliasName, groupKey: t.groupKey, levelCount: t.levelCount, pass: trackPass, levelRows, external: ext, http4xx: f4 });
  log(`${trackPass ? "PASS" : "FAIL"}  ${t.gameId} mode=${t.mode} ${t.aliasName} (${t.levelCount}关) ${levelRows.map((r) => r.level + (r.pass ? "✓" : "✗")).join(",")}${ext.length ? " EXT=" + ext.length : ""}${f4.length ? " 4xx=" + f4.length : ""}`);
  if (ext.length) ext.slice(0, 3).forEach((u) => log("     ! ext", u.slice(0, 120)));
  if (f4.length) f4.slice(0, 3).forEach((u) => log("     ! 4xx", u.slice(0, 120)));
}

const summary = {
  playableTracks: catalog.tracks.filter((t) => t.playable).length,
  tracks: results.length,
  tracksPassed: results.filter((r) => r.pass).length,
  renders: totalRenders, rendersPassed: passedRenders,
  externalTotal: external.size, http4xxTotal: http4xx.length,
  failed: results.filter((r) => !r.pass).map((r) => ({ gameId: r.gameId, aliasName: r.aliasName, levelRows: r.levelRows, external: r.external, http4xx: r.http4xx })),
};
writeFileSync(join(OUT, "catalog-tracks.json"), JSON.stringify(summary, null, 1));
log(`=== summary: ${summary.tracksPassed}/${summary.tracks} tracks, ${passedRenders}/${totalRenders} renders, external=${external.size}, 4xx=${http4xx.length} ===`);
log(summary.tracksPassed === summary.tracks && external.size === 0 ? "ALL CATALOG TRACKS PASS (OFFLINE)" : "SOME TRACKS FAILED");
await browser.close();
process.exit(summary.tracksPassed === summary.tracks ? 0 : 1);
