// Draft round-trip for the blockly (图形化) track.
//
// The blocks of a level are stored as a Blockly workspace serialization, so the
// restore has to bring the blocks back - not only the text of the code editor.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";

const IDE = process.env.IDE || "http://127.0.0.1:8081";
const BASE = process.env.BASE || "http://127.0.0.1:8080";
const GAME = process.env.G || "24098701";
const MODE = "0";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "cls1234", name: "积木草稿", grade: 9, language: "python" }) });
const ck = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = ck.join(";").match(/icode_local_sid=([^;]+)/)[1];
const uid = (await reg.json()).data.userId;
log("account", phone, "userId", uid);

async function openCtx() {
  const browser = await launchIdeBrowser({ headless: true });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(90000);
  return { browser, page };
}
const levelId = (page) => page.evaluate(() => { try { return window.bridge.getCurrentLevelData().levelid; } catch (e) { return -1; } });
const blocks = (page) => page.evaluate(() => {
  try {
    const vm = document.getElementById("app").__vue__;
    const ws = vm.$store.state.Workspace;
    return { top: ws.getTopBlocks(false).length, all: ws.getAllBlocks(false).length };
  } catch (e) { return { top: -1, all: -1 }; }
});
async function hostDraft(level) {
  const r = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=${MODE}&levelId=${level}&userId=${uid}`)).json();
  return r && r.data ? r.data : null;
}
async function clickText(page, text) {
  return page.evaluate((t) => {
    const all = [...document.querySelectorAll("*")].filter((e) => (e.textContent || "").includes(t) && e.getBoundingClientRect().width > 0);
    const inner = all.filter((e) => ![...e.querySelectorAll("*")].some((c) => (c.textContent || "").includes(t) && c.getBoundingClientRect().width > 0));
    if (!inner[0]) return false;
    inner[0].click();
    return true;
  }, text);
}
async function gotoLevel(page, n) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.evaluate(() => { const b = document.querySelector("#stopCode"); if (b) b.click(); });
    await page.waitForTimeout(400);
    await clickText(page, "菜单").catch(() => {});
    await page.waitForTimeout(1800);
    const clicked = await page.evaluate((t) => {
      const item = [...document.querySelectorAll(".el-carousel__item")].find((e) => e.classList.contains("is-active"));
      if (!item) return false;
      const s = [...item.querySelectorAll("span.smalli")].find((x) => (x.textContent || "").trim() === String(t));
      if (!s) return false;
      s.click();
      return true;
    }, n);
    if (clicked) {
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(400);
        if (await levelId(page) === n) { await page.waitForTimeout(2500); return true; }
      }
    }
    await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); });
    await page.waitForTimeout(800);
  }
  return false;
}

const results = { A: null, B: null };

{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026&userId=${uid}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(9000);
  log("A) level =", await levelId(page), "blocks =", JSON.stringify(await blocks(page)));

  // Drop one block into the workspace, the way a student drags one out.
  await page.evaluate(() => {
    const vm = document.getElementById("app").__vue__;
    const ws = vm.$store.state.Workspace;
    const b = ws.newBlock("dev_step");
    b.initSvg();
    b.moveBy(60, 40);
    b.render();
    ws.render();
  });
  await page.waitForTimeout(2500);
  log("A) blocks after edit =", JSON.stringify(await blocks(page)));
  log("A) host L1 =", JSON.stringify(await hostDraft(1)).slice(0, 220));

  const ok2 = await gotoLevel(page, 2);
  log("A) moved to L2 =", ok2, "levelid =", await levelId(page), "blocks =", JSON.stringify(await blocks(page)));
  const ok1 = await gotoLevel(page, 1);
  log("A) moved back to L1 =", ok1, "levelid =", await levelId(page));
  await page.waitForTimeout(2000);
  const b1 = await blocks(page);
  results.A = { ok: b1.top >= 1, blocks: b1 };
  log("A) blocks on L1 =", JSON.stringify(b1));
  await browser.close();
}

{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026&userId=${uid}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(9000);
  const b = await blocks(page);
  results.B = { ok: b.top >= 1, blocks: b };
  log("B) fresh session blocks on L1 =", JSON.stringify(b));
  await browser.close();
}

const h1 = await hostDraft(1);
const h2 = await hostDraft(2);
log("host L1 =", JSON.stringify(h1).slice(0, 220));
log("host L2 =", JSON.stringify(h2).slice(0, 220));

const pass = results.A.ok && results.B.ok && h1 && h1.code && h1.code.indexOf("dev_step") >= 0;
console.log("\n### BLOCKLY DRAFT ROUND-TRIP:", pass ? "PASS" : "FAIL");
console.log("    A same-session come back :", results.A.ok ? "PASS" : "FAIL", JSON.stringify(results.A.blocks));
console.log("    B new session come back  :", results.B.ok ? "PASS" : "FAIL", JSON.stringify(results.B.blocks));
console.log("    host stored the blocks   :", h1 && h1.code && h1.code.indexOf("dev_step") >= 0 ? "yes" : "NO");
process.exit(pass ? 0 : 1);
