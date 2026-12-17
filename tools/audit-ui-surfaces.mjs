// UI-surface audit: every dialog/panel must composite opaque (no ancestor opacity/filter),
// and the remaining surfaces (error dialog, level map) must be opaque too.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const GAME = process.env.G || "26117711";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const phone = "136" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "run1234", name: "界面验证", grade: 9, language: "python" }) });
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

// helper injected once: composite opacity of an element = product of ancestor opacities
const AUDIT = `(sel) => {
  const el = document.querySelector(sel);
  if (!el) return { sel, missing: true };
  let node = el, prod = 1, minFilter = 1;
  while (node && node !== document.documentElement) {
    const cs = getComputedStyle(node);
    prod *= parseFloat(cs.opacity);
    const f = cs.filter;
    if (f && f !== "none") { const m = /opacity\\(([\\d.]+)\\)/.exec(f); if (m) minFilter = Math.min(minFilter, parseFloat(m[1])); }
    node = node.parentElement;
  }
  const cs = getComputedStyle(el);
  return { sel, compositeOpacity: +(prod * minFilter).toFixed(3), bgColor: cs.backgroundColor,
    bgImage: cs.backgroundImage === "none" ? "none" : cs.backgroundImage.slice(0, 40),
    w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height),
    visible: el.offsetParent !== null };
}`;

// --- 1) level map panel
await page.locator("text=菜单").first().click({ timeout: 15000 });
await page.waitForTimeout(2200);
log("map panel  :", JSON.stringify(await page.evaluate(`(${AUDIT})(".chkBOx")`)));
log("carousel   :", JSON.stringify(await page.evaluate(`(${AUDIT})(".el-carousel__item.is-active")`)));
log("level chip :", JSON.stringify(await page.evaluate(`(${AUDIT})(".el-carousel__item.is-active span.smalli")`)));
await page.screenshot({ path: "evidence/verify-map-panel.png" });
await page.evaluate(() => { const b = [...document.querySelectorAll(".bigImg img,.chkBOx img,.closeImg")]; });
await page.keyboard.press("Escape");
await page.evaluate(() => { window.bridge.sendToGame && window.bridge.sendToGame({ method: "noop" }); });
// close the map the way the UI does: click the mask
await page.evaluate(() => { const m = document.querySelector(".chkMask"); if (m) m.click(); });
await page.waitForTimeout(1200);

// --- 2) error dialog: RUN with only comments (the reported "你似乎还没有输入代码哦")
await page.evaluate(() => { window.editor.setValue("#Dev.step(3)", "-1"); });
await page.waitForTimeout(300);
await page.evaluate(() => document.getElementById("runCode").click());
await page.waitForTimeout(3500);
const errDlg = await page.evaluate(`(${AUDIT})(".failDialog")`);
log("error dialog:", JSON.stringify(errDlg));
const errTxt = await page.evaluate(() => { const d = document.querySelector(".failDialog"); return d && d.offsetParent !== null ? (d.innerText || "").replace(/\s+/g, " ").slice(0, 90) : null; });
log("error text  :", JSON.stringify(errTxt));
await page.screenshot({ path: "evidence/verify-error-dialog.png" });

// --- 3) exit dialog
await page.evaluate(() => { const d = document.querySelector(".failDialog"); const b = d && [...d.querySelectorAll(".adoptLeftBtn,.adoptRightBtn")][0]; if (b) b.click(); });
await page.waitForTimeout(1500);
await page.locator("text=退出").first().click({ timeout: 15000 });
await page.waitForTimeout(2000);
log("exit dialog :", JSON.stringify(await page.evaluate(`(${AUDIT})(".failDialogChina")`)));
await browser.close();
