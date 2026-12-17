// Which requests never finish on a cold load? Compare the server's bytes with
// the bytes on disk for every image the level asks for.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "net");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "net", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
const seen = new Map();
page.on("response", (r) => { const e = seen.get(r.url()) || { url: r.url(), status: r.status(), type: r.request().resourceType(), finished: false, failed: false, len: null, ct: r.headers()["content-type"] || "" }; e.status = r.status(); e.ct = r.headers()["content-type"] || ""; seen.set(r.url(), e); });
page.on("requestfinished", (r) => { const e = seen.get(r.url()) || { url: r.url(), type: r.request().resourceType() }; e.finished = true; seen.set(r.url(), e); });
page.on("requestfailed", (r) => { const e = seen.get(r.url()) || { url: r.url(), type: r.request().resourceType() }; e.failed = true; e.err = r.failure() ? r.failure().errorText : ""; seen.set(r.url(), e); });
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(14000);
const list = [...seen.values()];
const pending = list.filter((e) => !e.finished && !e.failed);
log("requests=" + list.length + " pending=" + pending.length + " failed=" + list.filter((e) => e.failed).length);
for (const e of pending.slice(0, 15)) log("  PENDING " + e.status + " " + e.type + " " + e.ct + " " + e.url);
for (const e of list.filter((x) => x.failed).slice(0, 10)) log("  FAILED " + e.status + " " + e.type + " " + e.err + " " + e.url);
const imgs = list.filter((e) => e.type === "image" || /\.(png|jpg|jpeg|gif|webp)(\?|$)/i.test(e.url));
log("image-ish requests: " + imgs.length + " pending " + imgs.filter((e) => !e.finished && !e.failed).length);
fs.writeFileSync(path.join(OUT, "cold-requests.json"), JSON.stringify(list, null, 1));
// verify a few image bytes served by the local server vs disk
for (const e of imgs.slice(0, 6)) {
  const u = new URL(e.url); const rel = u.pathname.replace(/^\/+/, "");
  const disk = path.join("ide-live", "mirror", "ide", rel);
  let served = null, diskInfo = null;
  try { const r = await fetch(e.url); const b = Buffer.from(await r.arrayBuffer()); served = { len: b.length, magic: b.slice(0, 8).toString("hex"), status: r.status, ct: r.headers.get("content-type") }; } catch (err) { served = { err: err.message }; }
  try { const st = fs.statSync(disk); const head = fs.readFileSync(disk).slice(0, 8).toString("hex"); diskInfo = { len: st.size, magic: head }; } catch (err) { diskInfo = { err: err.message, path: disk }; }
  log("  IMG " + rel + "\n     served=" + JSON.stringify(served) + "\n     disk  =" + JSON.stringify(diskInfo));
}
await browser.close();
