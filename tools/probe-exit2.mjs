import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081";
const GAME = process.env.G || "26117711";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(4000);
// list candidate 退出 elements
const cands = await page.evaluate(() => [...document.querySelectorAll("*")].filter(e => (e.textContent || "").trim() === "退出" || (e.textContent || "").trim() === "☓ 退出").slice(0, 8).map(e => ({ tag: e.tagName, cls: e.className, txt: e.textContent.trim(), w: Math.round(e.getBoundingClientRect().width), h: Math.round(e.getBoundingClientRect().height) })));
log("退出 candidates:", JSON.stringify(cands, null, 1));
await page.locator("text=退出").first().click({ timeout: 15000 });
await page.waitForTimeout(2500);
const st = await page.evaluate(() => ({
  masks: [...document.querySelectorAll(".codeIndexDialogMask")].map(m => ({ w: Math.round(m.getBoundingClientRect().width), h: Math.round(m.getBoundingClientRect().height), vis: m.offsetParent !== null, kids: [...m.children].map(c => c.className) })),
  failChina: [...document.querySelectorAll(".failDialogChina")].map(d => ({ w: Math.round(d.getBoundingClientRect().width), h: Math.round(d.getBoundingClientRect().height), vis: d.offsetParent !== null, bg: getComputedStyle(d).backgroundColor, txt: (d.innerText || "").replace(/\s+/g, " ").slice(0, 80) })),
  btns: [...document.querySelectorAll(".adoptLeftBtn,.adoptRightBtn,.failSkip")].map(b => ({ cls: b.className, w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), label: getComputedStyle(b, "::after").content })),
}));
log("after click:", JSON.stringify(st, null, 1));
await page.screenshot({ path: "evidence/probe-exit-dialog.png" });
await browser.close();
