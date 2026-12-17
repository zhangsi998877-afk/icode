// Verify the level map is fully opaque AND closable by its own visible X button.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const GAME = process.env.G || "26117711";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const phone = "135" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "run1234", name: "地图验证", grade: 9, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4000);
await page.locator("text=菜单").first().click({ timeout: 15000 });
await page.waitForTimeout(2500);
const surfaces = await page.evaluate(() => {
  const pick = (sel) => { const e = document.querySelector(sel); if (!e) return { sel, missing: true };
    const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    return { sel, w: Math.round(r.width), h: Math.round(r.height), bg: cs.backgroundColor, bgImg: cs.backgroundImage === "none" ? "none" : cs.backgroundImage.slice(0, 34), label: (getComputedStyle(e, "::after").content || "").replace(/"/g, "") }; };
  return [pick(".chkBOx"), pick(".el-carousel__item.is-active"), pick(".del"), pick(".mark"), pick(".map")];
});
console.log("map surfaces:"); surfaces.forEach(s => console.log("   ", JSON.stringify(s)));
await page.screenshot({ path: "evidence/verify-map-panel.png" });
// click the real X
const pt = await page.evaluate(() => { const d = document.querySelector(".del"); if (!d) return null; const r = d.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
log("close button at", JSON.stringify(pt));
await page.mouse.click(pt.x, pt.y);
await page.waitForTimeout(1500);
const closed = await page.evaluate(() => { const m = document.querySelector(".chkMask"); return { display: m ? getComputedStyle(m).display : "gone", maskCovers: m ? (m.offsetParent !== null) : false }; });
log("after close:", JSON.stringify(closed));
// now 退出 must be clickable
let exitOk = false;
try { await page.locator("text=退出").first().click({ timeout: 8000 }); exitOk = true; } catch (e) { log("exit blocked:", e.message.split("\n")[0]); }
await page.waitForTimeout(2000);
const exitDlg = await page.evaluate(() => { const d = document.querySelector(".failDialogChina"); return d ? { w: Math.round(d.getBoundingClientRect().width), bg: getComputedStyle(d).backgroundColor } : null; });
log("exit clickable:", exitOk, "| exit dialog:", JSON.stringify(exitDlg));
console.log("\n### MAP CLOSE + RE-ENTRY:", (closed.maskCovers === false && exitOk && exitDlg) ? "PASS" : "FAIL");
await browser.close();
