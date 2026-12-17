// The real student path: an assigned level + a FRESH IDE load must enter that level.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const GAME = process.env.G || "26117712";
const LV = Number(process.env.LV || 57);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const cfg = await (await fetch(`${IDE}/GameConfig/${GAME}.json`)).json();
const want = cfg.Mars_MarsSheetData[String(LV)];

const phone = "134" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "run1234", name: "指派关卡", grade: 9, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const uid = rb.data.userId;
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LV}&userId=${uid}`);
log(`assigned level ${LV} (rawLevel=${want.rawLevel}) to userId=${uid}`);
const before = (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}&userId=${uid}`)).json()).data.runs[`${GAME}::${uid}`];
log("saved progress:", JSON.stringify(before));

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
const bodies = [];
page.on("request", r => { if (/getCheckPointer/.test(r.url())) bodies.push(r.postData() || ""); });
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(5000);
const got = await page.evaluate(() => { const d = window.bridge.getCurrentLevelData(); return { levelid: d.levelid, rawLevel: d.rawLevel, header: (((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[0]) }; });
log("fresh load ->", JSON.stringify(got));
log("GET_CHECK_POINTER bodies:", bodies.join(" || "));
const ok = got.levelid === LV && got.rawLevel === want.rawLevel;
console.log("\n### ASSIGNED LEVEL ON FRESH LOAD:", ok ? "PASS" : "FAIL", `(want level ${LV} rawLevel ${want.rawLevel})`);
await browser.close();
process.exit(ok ? 0 : 1);
