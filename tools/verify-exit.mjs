// (2) 退出 returns to the practice portal   (4) dialogs are opaque and labelled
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

log("__ICODE_PORTAL__ =", await page.evaluate(() => window.__ICODE_PORTAL__));
await page.locator("text=退出").first().click({ timeout: 15000 });
await page.waitForTimeout(2200);

const dlg = await page.evaluate(() => {
  const d = document.querySelector(".failDialogChina");
  if (!d || d.offsetParent === null) return { present: false };
  const cs = getComputedStyle(d), r = d.getBoundingClientRect();
  const btns = [...d.querySelectorAll(".adoptLeftBtn,.adoptRightBtn,.failSkip")].map(b => {
    const bs = getComputedStyle(b), br = b.getBoundingClientRect();
    return { cls: b.className.replace(/bg_\S+/g, "").trim(), w: Math.round(br.width), h: Math.round(br.height),
      bg: bs.backgroundColor, label: (getComputedStyle(b, "::after").content || "").replace(/"/g, "") };
  });
  return { present: true, w: Math.round(r.width), h: Math.round(r.height), bgColor: cs.backgroundColor,
    bgImage: cs.backgroundImage, border: cs.borderTopColor, btns };
});
log("exit dialog:", JSON.stringify(dlg, null, 1));
await page.screenshot({ path: "evidence/verify-exit-dialog.png" });

const opaque = dlg.present && dlg.bgColor !== "rgba(0, 0, 0, 0)" && dlg.bgImage === "none";
const labelled = (dlg.btns || []).filter(b => b.w > 20 && b.h > 20 && b.bg !== "rgba(0, 0, 0, 0)" && b.label);
console.log("\n### DIALOG OPAQUE:", opaque ? "PASS" : "FAIL", "->", dlg.bgColor, dlg.bgImage);
console.log("### BUTTONS VISIBLE+LABELLED:", labelled.length >= 2 ? "PASS" : "FAIL");
labelled.forEach(b => console.log("      ", b.label, b.w + "x" + b.h, b.bg));

const pt = await page.evaluate(() => {
  const d = document.querySelector(".failDialogChina");
  const b = [...d.querySelectorAll(".adoptLeftBtn,.adoptRightBtn")].find(x => (getComputedStyle(x, "::after").content || "").includes("确认退出"));
  if (!b) return null; const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});
log("clicking 确认退出 at", JSON.stringify(pt));
await page.mouse.click(pt.x, pt.y);
await page.waitForTimeout(4000);
const landed = await page.evaluate(() => ({ url: location.href, len: (document.body.innerText || "").trim().length, head: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 160) }));
log("landed:", JSON.stringify(landed, null, 1));
await page.screenshot({ path: "evidence/verify-after-exit.png" });
const onPortal = /\/portal/.test(landed.url) && landed.len > 40;
console.log("\n### EXIT -> PORTAL:", onPortal ? "PASS" : "FAIL", "->", landed.url);
await browser.close();
process.exit(onPortal && opaque && labelled.length >= 2 ? 0 : 1);
