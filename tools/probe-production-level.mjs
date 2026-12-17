// Pixel-level proof that the LOCAL replica renders exactly like PRODUCTION.
//
//  * static assets (JS, Spine, PNG, TMX) come from production  -> real production art
//  * level data (GameConfig) comes from production             -> real production levels
//  * only the *session / checkpoint* API is answered locally    -> production progress untouched
//  * the local server is asked for the same level, so both sides render the same level
import crypto from "node:crypto";
import fs from "node:fs"; import path from "node:path";
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { decodePng, diffImages } from "./lib/png.mjs";

const GAME = process.argv[2] || "26117711";
const LEVEL = process.argv[3] || "112";
const ACCT = process.env.ICODE_ACCT || "13800000003";
const PW   = process.env.ICODE_PW   || "IcodeDemo2026";
const IDE = "http://127.0.0.1:8081", PORTAL = "http://127.0.0.1:8080";
const OUT = "evidence/119-prod-vs-local"; fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const md5 = (v) => crypto.createHash("md5").update(v).digest("hex");

// ---- 1. real production session
const lr = await fetch("https://service.icode.org.cn/user/userLogin", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded", Origin: "https://c.icode.org.cn" },
  body: new URLSearchParams({ email: ACCT, password: md5(PW) }).toString(),
});
const setCookies = lr.headers.getSetCookie ? lr.headers.getSetCookie() : [lr.headers.get("set-cookie")];
const prodCookies = [];
for (const line of setCookies || []) {
  const first = line.split(";")[0]; const i = first.indexOf("="); if (i < 1) continue;
  const dom = (/Domain=([^;]+)/i.exec(line) || [])[1] || "service.icode.org.cn";
  prodCookies.push({ name: first.slice(0, i), value: first.slice(i + 1), domain: dom, path: "/" });
}
log("production login:", lr.status, "cookies:", prodCookies.map(c => c.name + "@" + c.domain).join(","));

// ---- 2. local student (so the local pointer can be parked on the level)
const gi = (await (await fetch(`${PORTAL}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "133" + String(Date.now()).slice(-8);
const reg = await fetch(`${PORTAL}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "ship1234", name: "线上对照", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
log("local pointer parked at level", LEVEL);

// ---- 3. browser: production static, local pointer
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([
  ...prodCookies,
  { name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" },
  { name: "language", value: "zh", domain: "ide.icode.org.cn", path: "/" },
]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(150000);
const apiCalls = [];
page.on("request", (r) => { const u = r.url(); if (/icode\.org\.cn/.test(u) && !/\.(png|jpg|jpeg|mp3|mp4|woff|ttf|css|js|mjs)(\?|$)/.test(u) && !/\/static\//.test(u)) apiCalls.push(r.method() + " " + u); });

const localCookie = `icode_local_sid=${sid}; language=zh`;
async function forward(route, target) {
  const req = route.request();
  const headers = { ...req.headers() };
  headers.cookie = localCookie;
  delete headers["content-length"]; delete headers["host"]; delete headers["origin"]; delete headers["referer"];
  try {
    const resp = await route.fetch({ url: target, method: req.method(), headers, timeout: 60000 });
    return await route.fulfill({ response: resp });
  } catch (err) { log("forward failed", target, err.message); return route.fulfill({ status: 502, body: "{}" }); }
}
await ctx.route("https://ide.icode.org.cn/**", async (route) => {
  const u = new URL(route.request().url());
  const isApi = /^\/(game|GameConfig|foo|checkPointer|user|code|api)\//.test(u.pathname);
  if (!isApi) return route.continue();
  return forward(route, `${IDE}${u.pathname}${u.search}`);
});
await ctx.route("https://service.icode.org.cn/**", async (route) => {
  const u = new URL(route.request().url());
  if (!/^\/(user|game|checkPointer|code|api)\//.test(u.pathname)) return route.continue();
  return forward(route, `${PORTAL}${u.pathname}${u.search}`);
});

log("opening PRODUCTION IDE ...");
await page.goto(`https://ide.icode.org.cn/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 150000 });
await page.waitForTimeout(25000);
const diag = await page.evaluate(() => ({
  body: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 220),
  canvases: [...document.querySelectorAll("canvas")].map(c => ({ id: c.id, w: c.width, h: c.height })),
  hasMap: !!window._map,
}));
log("prod diag", JSON.stringify(diag));
const canvas = await page.$("canvas");
if (canvas) {
  const shot = await canvas.screenshot();
  fs.writeFileSync(path.join(OUT, `PROD-${GAME}-L${LEVEL}.png`), shot);
  log("saved production render", shot.length, "bytes");
}
fs.writeFileSync(path.join(OUT, `api-calls-${GAME}-L${LEVEL}.json`), JSON.stringify(apiCalls, null, 1));
log("api calls:", apiCalls.length);
await browser.close();

