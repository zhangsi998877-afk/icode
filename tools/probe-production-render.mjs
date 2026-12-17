// Ground truth: render the PRODUCTION IDE (ide.icode.org.cn) for the same level,
// forwarding only the API calls to the local backend. Static assets come from production.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const BASE = "http://127.0.0.1:8080", LOCAL_IDE = "http://127.0.0.1:8081";
const OUT = "evidence/99-ship-focus"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "134" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "生产对照", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
await fetch(`${LOCAL_IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([
  { name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" },
  { name: "language", value: "zh", domain: "ide.icode.org.cn", path: "/" },
]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);

const bad = [];
page.on("response", (r) => { const u=r.url(); if (/ide\.icode\.org\.cn/.test(u) && !/\.(png|jpg|mp3|mp4|woff|ttf|css|js)(\?|$)/.test(u)) log("  RESP", r.status(), u); if (r.status() >= 400) bad.push(r.status() + " " + u); });
page.on("pageerror", (e) => bad.push("pageerror: " + e.message));

// forward API traffic to the local backend, keep every static asset from production
await ctx.route("https://ide.icode.org.cn/**", async (route) => {
  const url = route.request().url();
  const u = new URL(url);
  const isApi = /^\/(game|GameConfig|foo|checkPointer|user|code|api)\//.test(u.pathname);
  if (!isApi) return route.continue();
  const local = `${LOCAL_IDE}${u.pathname}${u.search}`;
  try {
    const headers = { ...route.request().headers() };
    headers.cookie = `icode_local_sid=${sid}; language=zh`;
    delete headers["content-length"];
    const resp = await route.fetch({ url: local, method: route.request().method(), headers, timeout: 60000 });
    return await route.fulfill({ response: resp });
  } catch (err) {
    log("api forward failed", local, err.message);
    return route.fulfill({ status: 502, body: "{}" });
  }
});

log("opening production IDE ...");
try {
  await page.goto(`https://ide.icode.org.cn/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 120000 });
} catch (e) { log("goto failed:", e.message); }
const okRender = await waitForLevelRendered(page, 90000);
log("rendered:", okRender, "url:", page.url());
await page.waitForTimeout(20000);
const diag = await page.evaluate(() => ({ hasCc: typeof window.cc, hasBridge: !!window.bridge, keys: window.bridge ? Object.keys(window.bridge).slice(0,20) : null, bodyText: (document.body.innerText||"").slice(0,300), canvases: [...document.querySelectorAll("canvas")].map(c=>({id:c.id,w:c.width,h:c.height})) }));
log("diag", JSON.stringify(diag));
const canvas = await page.$("canvas");
if (canvas) {
  const shot = await canvas.screenshot();
  fs.writeFileSync(`${OUT}/PROD-${GAME}-L${LEVEL}.png`, shot);
  log("saved production canvas screenshot", shot.length, "bytes");
} else log("NO CANVAS");
log("errors:", JSON.stringify(bad.slice(0, 12), null, 1));
await browser.close();

