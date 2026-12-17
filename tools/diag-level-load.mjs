// Diagnose a level that refuses to load: capture console errors, page errors and
// every failed network request so the failure has a cause, not just a symptom.
import { launchIdeBrowser, newIdePage } from "./lib/ide-browser.mjs";
import fs from "node:fs";

const GAME = process.argv[2] || "26116611";
const LEVEL = process.argv[3] || "31";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "131" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "诊断", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);

const errors = [], console_ = [], failed = [], notFound = [], all = [];
page.on("console", (m) => { const t = m.text(); if (m.type() === "error" || m.type() === "warning") console_.push(m.type() + ": " + t.slice(0, 400)); });
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 600)));
page.on("requestfailed", (r) => failed.push(r.method() + " " + r.url().slice(0, 200) + " :: " + (r.failure() && r.failure().errorText)));
page.on("response", (r) => { all.push(r.status() + " " + r.request().method() + " " + r.url()); if (r.status() >= 400) notFound.push(r.status() + " " + r.url().slice(0, 200)); });
page.on("requestfinished", (r) => { const u = r.url(); if (!all.some(x => x.endsWith(" " + u))) all.push("? " + r.method() + " " + u); });

await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
for (let i = 0; i < 24; i++) {
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => ({
    hasMap: !!window._map,
    pct: (() => { try { return cc.loader.getPercent(); } catch (e) { return "n/a"; } })(),
    body: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 160),
  }));
  log("t=" + ((i + 1) * 2.5).toFixed(1) + "s hasMap=" + st.hasMap + " loader=" + st.pct);
  if (st.hasMap) break;
}
const final = await page.evaluate(() => ({ hasMap: !!window._map, body: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 200) }));
console.log("=== FINAL ===", JSON.stringify(final));
console.log("=== pageerrors (" + errors.length + ") ==="); errors.slice(0, 15).forEach(e => console.log("  " + e));
console.log("=== console err/warn (" + console_.length + ") ==="); console_.slice(0, 25).forEach(e => console.log("  " + e));
console.log("=== http>=400 (" + notFound.length + ") ==="); notFound.slice(0, 25).forEach(e => console.log("  " + e));
console.log("=== requestfailed (" + failed.length + ") ==="); failed.slice(0, 25).forEach(e => console.log("  " + e));
fs.writeFileSync(`evidence/119-prod-vs-local/diag-${GAME}-L${LEVEL}.json`, JSON.stringify({ final, errors, console: console_, notFound, failed, all }, null, 1));
fs.writeFileSync(`evidence/119-prod-vs-local/reqs-${GAME}-L${LEVEL}.txt`, all.join("\n"));
await browser.close();
