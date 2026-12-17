// Runtime asset probe (multi-level, multi-track).
// Opens the LOCAL IDE in a real Chrome for several real levels of several tracks
// and records EVERY request the engine makes, with its status. A non-200 that the
// upstream origin also 404s is expected; a non-200 the upstream origin DOES serve
// is a real local gap and fails the probe.
import { chromium } from "playwright-core";
import { writeFileSync, readFileSync } from "node:fs";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const IDE = process.env.IDE || "http://127.0.0.1:8081";
const OUT = process.env.OUT || "evidence/81-integrity/ide-runtime-assets.json";
const COMBOS = [
  ["26117701", "1"], ["26117701", "40"],
  ["26117702", "1"], ["26117702", "60"],
  ["26117711", "1"], ["26117711", "80"],
  ["26117712", "1"], ["26117712", "28"], ["26117712", "57"], ["26117712", "120"],
  ["26117721", "1"], ["26117722", "1"], ["26117722", "100"],
];

const upstreamKnown = new Set();
for (const f of ["ide-live/map-asset-failures.json", "ide-live/raw-asset-failures.json"]) {
  try {
    const j = JSON.parse(readFileSync(f, "utf8"));
    for (const x of (Array.isArray(j) ? j : j.failures || [])) upstreamKnown.add(x.url || String(x));
  } catch {}
}
// The upstream origin also 404s these (captured while mirroring the real IDE).
const upstreamExtras = [
  "/static/game/res/raw-assets/a4/a49ef622-c8be-4623-8c84-23122c1ed93b.plist",
  "/static/game/res/raw-assets/10/10458898-7e55-4d4a-b7b9-07473c664b36.plist",
  "/static/game/res/raw-assets/3a/3a60192d-f8e5-4846-87de-6124f734e72d.plist",
  "/static/game/res/raw-assets/76/767050fd-379c-4815-b218-f9b342b9eda7.plist",
  "/static/game/res/raw-assets/9e/9ec21a5c-7005-4e33-bbf1-9c6019f8adcd.plist",
  "/static/game/res/raw-assets/71/7199d4b2-006a-4a02-acf7-897efdc23cbe.rar",
];
for (const u of upstreamExtras) upstreamKnown.add(u);

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--disable-gpu", "--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });

const perCombo = [];
const allBad = [];
let total = 0;
for (const [game, level] of COMBOS) {
  const page = await ctx.newPage();
  const rows = new Map();
  const errors = [];
  page.on("response", (r) => {
    const u = r.url();
    if (!u.startsWith(IDE)) return;
    const e = rows.get(u) || { url: u, status: r.status(), count: 0, bytes: 0, type: r.request().resourceType() };
    e.count++; e.status = r.status();
    rows.set(u, e);
  });
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 240)));
  const url = `${IDE}/?highLevel=1&mode=1&game=${game}&level=${level}&channel=learn_2026`;
  let navOk = true;
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 90000 });
  } catch { navOk = false; }
  await page.waitForTimeout(7000);
  // measure the transferred bytes of the engine's own assets
  for (const [u, e] of rows) {
    try { e.bytes = (await page.evaluate(async (uu) => { const r = await fetch(uu); return (await r.arrayBuffer()).byteLength; }, u)); } catch {}
  }
  const bad = [...rows.values()].filter((r) => r.status !== 200 && r.status !== 304);
  total += rows.size;
  for (const b of bad) allBad.push({ combo: game + "/" + level, ...b, path: new URL(b.url).pathname });
  perCombo.push({ game, level, navOk, requests: rows.size, nonOk: bad.length, pageErrors: errors.slice(0, 3) });
  await page.close();
}
await browser.close();

const unexplained = allBad.filter((b) => !upstreamKnown.has(b.path));
const report = {
  combos: perCombo,
  totalRequests: total,
  nonOk: allBad.map((b) => ({ combo: b.combo, path: b.path, status: b.status })),
  unexplainedNonOk: unexplained.map((b) => ({ combo: b.combo, path: b.path, status: b.status })),
  pass: unexplained.length === 0 && perCombo.every((c) => c.navOk && c.pageErrors.length === 0),
};
writeFileSync(OUT, JSON.stringify(report, null, 1));
for (const c of perCombo) console.log("  ", c.game + "/" + c.level, "requests=" + c.requests, "nonOk=" + c.nonOk, "pageErrors=" + c.pageErrors.length, c.pageErrors[0] || "");
console.log("total requests:", total, "| non-2xx:", allBad.length, "| unexplained:", unexplained.length);
for (const b of report.unexplainedNonOk) console.log("  ! ", b.combo, b.status, b.path);
console.log("### RUNTIME-ASSETS:", report.pass ? "PASS" : "FAIL");
process.exit(report.pass ? 0 : 1);
