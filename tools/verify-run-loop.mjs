// (3) RUN loop proven through the real controls: type code in the real Ace editor,
// click the real RUN button, the game wins, the win dialog is opaque, and
// 下一关 really advances the saved progress.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const GAME = process.env.G || "26117712";
const CODE = (process.env.CODE || "Dev.step(3)\nDev.step(-7)").replace(/\\n/g, "\n");
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// fresh account so progress starts at level 1
const phone = "137" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "run1234", name: "运行验证", grade: 9, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;
log("fresh account userId=" + userId + " primary=" + rb.data.primary.gameId);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
const submits = [];
page.on("request", r => { if (/updateGameInfo/.test(r.url())) submits.push({ len: (r.postData() || "").length, b64: /^[A-Za-z0-9+/=]+$/.test(r.postData() || "") }); });

const prog = async () => (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}&userId=${userId}`)).json()).data.runs[`${GAME}::${userId}`];

await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4000);
const lvl0 = await page.evaluate(() => window.bridge.getCurrentLevelData().levelid);
log("entered level", lvl0, "| progress before:", JSON.stringify(await prog()));

// type real code and click the real RUN button
await page.evaluate((c) => { window.editor.setValue(c, "-1"); }, CODE);
await page.waitForTimeout(400);
await page.evaluate(() => document.getElementById("runCode").click());
let started = false;
for (let i = 0; i < 40; i++) { await page.waitForTimeout(200); if (await page.evaluate(() => !!window._code_is_running)) { started = true; break; } }
log("RUN started (_code_is_running):", started);

// wait for the win dialog
let won = false, dlgInfo = null;
for (let i = 0; i < 90; i++) {
  await page.waitForTimeout(400);
  const d = await page.evaluate(() => {
    const el = document.querySelector(".successDialog") || document.querySelector(".adoptDialog.newPass");
    if (!el || el.offsetParent === null) return null;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect();
    const btns = [...el.querySelectorAll(".adoptLeftBtn,.adoptRightBtn")].map(b => ({ label: (getComputedStyle(b, "::after").content || "").replace(/"/g, ""), w: Math.round(b.getBoundingClientRect().width), bg: getComputedStyle(b).backgroundColor }));
    return { w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, bgImage: cs.backgroundImage, txt: (el.innerText || "").replace(/\s+/g, " ").slice(0, 90), btns };
  });
  if (d) { dlgInfo = d; won = true; break; }
}
log("win dialog:", JSON.stringify(dlgInfo, null, 1));
await page.screenshot({ path: "evidence/verify-win-dialog.png" });
log("encrypted updateGameInfo seen:", submits.filter(s => s.b64 && s.len > 50).length > 0);
await page.waitForTimeout(1500);
const progWin = await prog();
log("progress after win:", JSON.stringify(progWin));

// click the real 下一关 button
const pt = await page.evaluate(() => {
  const el = document.querySelector(".successDialog") || document.querySelector(".adoptDialog.newPass");
  const b = [...el.querySelectorAll(".adoptLeftBtn,.adoptRightBtn")].find(x => (getComputedStyle(x, "::after").content || "").includes("下一关"));
  if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
log("下一关 button:", JSON.stringify(pt));
if (pt) { await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(5000); }
const after = await page.evaluate(() => ({ lvl: window.bridge.getCurrentLevelData().levelid, raw: window.bridge.getCurrentLevelData().rawLevel, header: (((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[0]) }));
const progNext = await prog();
log("after 下一关:", JSON.stringify(after), "| progress:", JSON.stringify(progNext));
await page.screenshot({ path: "evidence/verify-after-next.png" });

const pass = started && won && dlgInfo && dlgInfo.bg !== "rgba(0, 0, 0, 0)" && dlgInfo.bgImage === "none"
  && after.lvl === 2 && progNext && progNext.levelId === 2 && progNext.history && progNext.history["1"];
console.log("\n### RUN LOOP:", pass ? "PASS" : "FAIL");
console.log("    started      :", started);
console.log("    win dialog   :", won, dlgInfo && (dlgInfo.bg + " / " + dlgInfo.bgImage));
console.log("    progress     :", progWin && progWin.levelId, "->", progNext && progNext.levelId, " history=", JSON.stringify(progNext && progNext.history));
console.log("    stage after  :", after.lvl, "header", after.header);
await browser.close();
process.exit(pass ? 0 : 1);
