// Before/after proof for the first-visit promo video overlay.
//
// "BEFORE"  = the upstream behaviour is reproduced by making the localStorage
//             write of "firstVideoVisible" a no-op, so the bundle's own
//             guard (getItem(...) == null) fires and the fullscreen promo
//             video is inserted.
// "AFTER"   = the shipped local build (app/ide.js pre-sets the flag).
//
// In both cases the level is 26116611 / L1, the track the bundle singles out.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 1;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "129-cold-audit", "promo-overlay");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const BLOCK = `
(() => {
  const st = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k, v) {
    if (k === "firstVideoVisible") return;   // pretend the guard never ran
    return st.apply(this, arguments);
  };
})();
`;

const STATE = () => {
  const ov = document.querySelector(".asc.videoShow");
  const v = ov ? ov.querySelector("video") : null;
  const cc = window.cc;
  let tan = 0;
  try {
    const cv = cc.game.canvas, gl = cv.getContext("webgl");
    if (gl) { const px = new Uint8Array(4 * 64); /* not readable reliably */ }
  } catch (e) {}
  return {
    overlay: !!ov,
    zIndex: ov ? getComputedStyle(ov).zIndex : null,
    size: ov ? [ov.offsetWidth, ov.offsetHeight] : null,
    video: v ? { paused: v.paused, currentTime: v.currentTime, duration: v.duration, readyState: v.readyState, src: (v.currentSrc || v.src || "").slice(-60) } : null,
    localStorageFlag: localStorage.getItem("firstVideoVisible"),
  };
};

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "promo1234", name: "遮罩对照", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;

const browser = await launchIdeBrowser({ headless: true });
const out = { gameId: GAME, level: LEVEL, at: new Date().toISOString() };

for (const mode of ["before", "after"]) {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  if (mode === "before") {
    // Strip the two scripts app/ide.js injects, so the page behaves exactly
    // like the upstream bundle does: no pre-set flag and no watchdog.
    await ctx.route("http://127.0.0.1:8081/**", async (route) => {
      const req = route.request();
      if (req.resourceType() !== "document") return route.continue();
      const resp = await route.fetch();
      let body = await resp.text();
      body = body.replace(/<script>\(function\(\)\{try\{localStorage\.setItem\("firstVideoVisible"[\s\S]*?<\/script>/g, "");
      body = body.replace(/<script>\(function\(\)\{var n=0;function c\(\)\{[\s\S]*?<\/script>/g, "");
      await route.fulfill({ response: resp, body, headers: { ...resp.headers(), "content-length": String(Buffer.byteLength(body)) } });
    });
  }
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(120000);
  await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
  await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded", timeout: 120000 });
  await waitForLevelRendered(page, 80000);
  await page.waitForTimeout(13000);
  const st = await page.evaluate(STATE);
  const canvas = await page.$("canvas");
  if (canvas) fs.writeFileSync(path.join(OUT, mode + "-canvas.png"), await canvas.screenshot());
  await page.screenshot({ path: path.join(OUT, mode + "-page.png") });
  out[mode] = st;
  log(mode, JSON.stringify(st));
  await ctx.close();
}
fs.writeFileSync(path.join(OUT, "overlay-proof.json"), JSON.stringify(out, null, 1));
log("wrote", path.join(OUT, "overlay-proof.json"));
await browser.close();
