// Acceptance test for the real student journey, run with the actual class
// account: login -> open the portal -> enter the IDE -> write a program ->
// run it -> leave the level -> come back -> the program is still there.
//
// This is the complaint this file was written for: the level showed a score
// and stars, but the editor was empty when the student came back.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";

const BASE = process.env.BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE || "http://127.0.0.1:8081";
const PHONE = process.env.PHONE || "13800000003";
const PASSWORD = process.env.PASSWORD || "IcodeDemo2026";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const MARK = "# 演示账号验收 " + Math.random().toString(36).slice(2, 8);

const login = await fetch(`${BASE}/portal/login`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone: PHONE, password: PASSWORD }) });
if (!login.ok) { console.error("LOGIN FAILED", login.status, await login.text()); process.exit(1); }
const cookies = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get("set-cookie")];
const sid = cookies.join(";").match(/icode_local_sid=([^;]+)/)[1];
const me = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: `icode_local_sid=${sid}` } })).json();
const userId = me.data.user.userId;
const primary = me.data.primary;
log("login ok", PHONE, "userId", userId, "name", me.data.user.name, "group", me.data.group && me.data.group.label);
log("primary track", primary.gameId, "mode", primary.mode, "levels", primary.levelCount, "progress", JSON.stringify(primary.progress));

const ideUrl = primary.ideUrl.replace(/^https?:\/\/[^/]+/, IDE).replace(/&amp;/g, "&");
log("ide url", ideUrl);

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
const editorValue = (page) => page.evaluate(() => { try { return String(window.editor.getValue()); } catch (e) { return "ERR:" + e.message; } });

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
        if (await levelId(page) === n) { await page.waitForTimeout(1800); return true; }
      }
    }
    await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); });
    await page.waitForTimeout(800);
  }
  return false;
}

async function typeCode(page, code) {
  await page.evaluate((text) => {
    const ed = window.editor;
    ed.session.getDocument().setValue(text);
    ed.clearSelection();
  }, code);
  await page.waitForTimeout(400);
}

async function runAndStop(page) {
  await page.evaluate(() => { const b = document.querySelector("#runCode"); if (b) b.click(); });
  await page.waitForTimeout(2500);
  await page.evaluate(() => { const b = document.querySelector("#stopCode"); if (b) b.click(); });
  await page.waitForTimeout(1500);
}

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok, detail }); log((ok ? "PASS " : "FAIL ") + name, detail == null ? "" : detail); };

// ---- 1. the portal shows the logged-in student -----------------------------
{
  const { browser, page } = await openCtx();
  await page.goto(`${BASE}/portal`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  const body = await page.evaluate(() => document.body.innerText || "");
  check("portal shows the student name", body.includes(me.data.user.name), me.data.user.name);
  check("portal shows the group", body.includes("我的组别"), "");
  await browser.close();
}

// ---- 2. write a program, run it, leave the level, come back ----------------
let level = 0;
{
  const { browser, page } = await openCtx();
  await page.goto(ideUrl, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  level = await levelId(page);
  log("entered level", level);
  await typeCode(page, MARK + "\nDev.step(1)");
  await runAndStop(page);
  const afterRun = await editorValue(page);
  check("program still in the editor after RUN", afterRun.includes(MARK.trim()), afterRun.slice(0, 60));

  const other = level === 2 ? 3 : 2;
  const okOther = await gotoLevel(page, other);
  check("left the level for level " + other, okOther, "levelid=" + (await levelId(page)));
  const okBack = await gotoLevel(page, level);
  check("came back to level " + level, okBack, "levelid=" + (await levelId(page)));
  await page.waitForTimeout(1500);
  const back = await editorValue(page);
  check("program restored after leaving and returning", back.includes(MARK.trim()), back.slice(0, 60));
  await browser.close();
}

// ---- 3. a completely new browser session sees the same program -------------
{
  const { browser, page } = await openCtx();
  await page.goto(ideUrl, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(7000);
  const v = await editorValue(page);
  check("program restored in a brand new browser session", v.includes(MARK.trim()), v.slice(0, 60));
  await browser.close();
}

// ---- 4. the score / stars of the account are intact -------------------------
{
  const me2 = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: `icode_local_sid=${sid}` } })).json();
  const p = me2.data.progress && me2.data.progress[primary.gameId];
  log("progress for the primary track:", JSON.stringify(p));
  check("progress and stars are stored on the account", !!p, JSON.stringify(p && { levelId: p.levelId, star: p.star, doneCount: p.doneCount }));
}

const failed = checks.filter((c) => !c.ok);
console.log("\n### STUDENT JOURNEY: " + (failed.length ? "FAIL" : "PASS"));
for (const c of checks) console.log("   " + (c.ok ? "PASS " : "FAIL ") + c.name + (c.detail ? "  " + c.detail : ""));
if (failed.length) process.exit(1);
