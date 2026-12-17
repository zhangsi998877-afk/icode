// Round-trip verification for the per-level editor draft.
//
// A student must find their own program still in the editor when they come back
// to a level they already worked on - in the same session after switching levels,
// in a later session on a different machine, and even for work that was never
// run. The production IDE restores code from a single localStorage slot that only
// applies when {gameId,levelId,mode} matches exactly, so the local replica has to
// hand the IDE the draft of the level that is actually being opened.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered, waitForEditor } from "./lib/ide-browser.mjs";

const IDE = process.env.IDE || "http://127.0.0.1:8081";
const BASE = process.env.BASE || "http://127.0.0.1:8080";
const GAME = process.env.G || "26117712";
const MODE = process.env.MODE || "1";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const CODE_L1 = "# draft L1 " + Math.random().toString(36).slice(2, 8);
const CODE_L2 = "# draft L2 " + Math.random().toString(36).slice(2, 8);
const CODE_L3 = "# draft L3 (never run) " + Math.random().toString(36).slice(2, 8);
const CODE_RST = "# draft reset " + Math.random().toString(36).slice(2, 8);

const phone = "134" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "cls1234", name: "草稿往返", grade: 9, language: "python" }) });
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

const editorValue = (page) => page.evaluate(() => { try { return window.editor ? window.editor.getValue() : ""; } catch (e) { return "ERR:" + e.message; } });
const levelId = (page) => page.evaluate(() => { try { return window.bridge.getCurrentLevelData().levelid; } catch (e) { return -1; } });
const slot = (page) => page.evaluate(() => { try { return localStorage.getItem("userAutoSaveCode"); } catch (e) { return "ERR"; } });
const draftContext = (page) => page.evaluate(() => { try { return window.__icodeDrafts ? window.__icodeDrafts.context() : null; } catch (e) { return null; } });

// Type into the editor the way a student does: the document is changed, not
// replaced through editor.setValue (which the IDE itself uses to fill the area).
async function typeCode(page, code) {
  await waitForEditor(page);
  await page.evaluate((text) => {
    const ed = window.editor;
    ed.session.getDocument().setValue(text);
    ed.clearSelection();
  }, code);
  await page.waitForTimeout(300);
}

// The RUN button starts the game; the IDE then covers the screen with its own
// overlay until the run is stopped.
async function runAndStop(page) {
  await page.evaluate(() => { const b = document.querySelector("#runCode"); if (b) b.click(); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const b = document.querySelector("#stopCode"); if (b) b.click(); });
  await page.waitForTimeout(1500);
}

// Click the innermost element that carries the given text. The DOM click
// reaches Vue's own handler even when the IDE's game overlay covers the page.
async function clickText(page, text) {
  return page.evaluate((t) => {
    const all = [...document.querySelectorAll("*")].filter((e) => (e.textContent || "").includes(t) && e.getBoundingClientRect().width > 0);
    const inner = all.filter((e) => ![...e.querySelectorAll("*")].some((c) => (c.textContent || "").includes(t) && c.getBoundingClientRect().width > 0));
    if (!inner[0]) return false;
    inner[0].click();
    return true;
  }, text);
}

// Open the level map and click the chip printed with the wanted level number.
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
        if (await levelId(page) === n) { await page.waitForTimeout(1800); return true; }
      }
    }
    // The chip is not on the visible carousel page - page forward and retry.
    await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); });
    await page.waitForTimeout(800);
  }
  return false;
}

async function hostDraft(level) {
  const r = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=${MODE}&levelId=${level}&userId=${uid}`)).json();
  return r && r.data ? r.data : null;
}

const results = { A: null, B: null, C: null, D: null };
let h1 = null, h2 = null, h3 = null;

// ---------- A: same session, L1 -> L2 -> back to L1 ----------
{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026&userId=${uid}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(5000);
  log("A) start level =", await levelId(page), "draft ctx =", JSON.stringify(await draftContext(page)));

  await typeCode(page, CODE_L1);
  await runAndStop(page);
  log("A) slot after RUN on L1 =", (await slot(page) || "null").slice(0, 140));
  log("A) host L1 after RUN     =", JSON.stringify(await hostDraft(1)).slice(0, 160));

  const ok2 = await gotoLevel(page, 2);
  log("A) moved to L2 =", ok2, "levelid =", await levelId(page));
  await typeCode(page, CODE_L2);
  await runAndStop(page);
  log("A) host L2 after RUN     =", JSON.stringify(await hostDraft(2)).slice(0, 160));

  const ok1 = await gotoLevel(page, 1);
  log("A) moved back to L1 =", ok1, "levelid =", await levelId(page));
  await page.waitForTimeout(1500);
  const v = await editorValue(page);
  results.A = { ok: String(v).trim() === CODE_L1, value: String(v).slice(0, 120) };
  log("A) editor on L1 =", JSON.stringify(results.A.value));
  h1 = await hostDraft(1);
  h2 = await hostDraft(2);
  await browser.close();
}

// ---------- B: brand new browser session, straight to L1 ----------
{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026&userId=${uid}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  log("B) fresh session landed on level =", await levelId(page));
  const v = await editorValue(page);
  results.B = { ok: String(v).trim() === CODE_L1, value: String(v).slice(0, 120) };
  log("B) editor on L1 =", JSON.stringify(results.B.value));
  await browser.close();
}

// ---------- C: work that was never run survives a level switch ----------
{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026&userId=${uid}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(5000);
  const ok3 = await gotoLevel(page, 3);
  log("C) moved to L3 =", ok3, "levelid =", await levelId(page));
  await typeCode(page, CODE_L3);
  await page.waitForTimeout(2200);            // autosave debounce
  log("C) host L3 before switch =", JSON.stringify(await hostDraft(3)).slice(0, 160));
  const ok4 = await gotoLevel(page, 4);
  log("C) moved to L4 =", ok4, "levelid =", await levelId(page));
  const okBack = await gotoLevel(page, 3);
  log("C) moved back to L3 =", okBack, "levelid =", await levelId(page));
  await page.waitForTimeout(1500);
  const v = await editorValue(page);
  results.C = { ok: String(v).trim() === CODE_L3, value: String(v).slice(0, 120) };
  log("C) editor on L3 =", JSON.stringify(results.C.value));
  h3 = await hostDraft(3);
  await browser.close();
}

// ---------- D: the reset-code button drops the draft of that level ----------
{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${MODE}&game=${GAME}&channel=learn_2026&userId=${uid}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(5000);
  // The IDE reopens on the level the student actually left off (the host
  // pointer follows the level switches), so after scenario C this session
  // starts on level 3, not level 1. Go to level 1 explicitly - otherwise
  // this scenario would reset level 3 and then assert on level 1.
  const atL1 = await gotoLevel(page, 1);
  log("D) moved to level 1 =", atL1, "levelid =", await levelId(page));
  await typeCode(page, CODE_RST);
  await runAndStop(page);
  const before = await hostDraft(1);
  await page.evaluate(() => { const b = document.querySelector(".resetButton"); if (b) b.click(); });
  await page.waitForTimeout(2500);
  await page.mouse.click(813, 583);            // the dialogs confirm button (canvas)
  await page.waitForTimeout(3000);
  const cleared = await hostDraft(1);
  const afterReset = await editorValue(page);
  results.D = {
    ok: !!before && !!before.code && !!cleared && !cleared.code && String(afterReset).trim() !== CODE_RST,
    value: String(afterReset).slice(0, 60)
  };
  log("D) before =", JSON.stringify(before && before.code), "after =", JSON.stringify(cleared && cleared.code),
      "editor =", JSON.stringify(results.D.value));
  await browser.close();
}

// ---------- host truth ----------
// (read in the scenarios above: scenario D resets the draft of level 1 on purpose)
log("host draft L1 =", JSON.stringify(h1).slice(0, 200));
log("host draft L2 =", JSON.stringify(h2).slice(0, 200));
log("host draft L3 =", JSON.stringify(h3).slice(0, 200));

const pass = results.A.ok && results.B.ok && results.C.ok && results.D.ok
  && h1 && h1.code && h1.code.trim() === CODE_L1
  && h2 && h2.code && h2.code.trim() === CODE_L2
  && h3 && h3.code && h3.code.trim() === CODE_L3;
console.log("\n### DRAFT ROUND-TRIP:", pass ? "PASS" : "FAIL");
console.log("    A same-session come back :", results.A.ok ? "PASS" : "FAIL", JSON.stringify(results.A.value));
console.log("    B new session come back  :", results.B.ok ? "PASS" : "FAIL", JSON.stringify(results.B.value));
console.log("    C un-run work survives   :", results.C.ok ? "PASS" : "FAIL", JSON.stringify(results.C.value));
console.log("    D reset drops the draft  :", results.D.ok ? "PASS" : "FAIL", JSON.stringify(results.D.value));
console.log("    host stored L1/L2/L3     :", [h1, h2, h3].map((h) => (h && h.code ? "yes" : "NO")).join("/"));
process.exit(pass ? 0 : 1);
