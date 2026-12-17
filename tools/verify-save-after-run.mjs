// Does a student's program survive a RUN, a hard crash and a brand new
// browser session - in BOTH tracks (text code and Blockly blocks)?
//
// The test is deliberately hostile:
//   1. the student writes a program / places blocks
//   2. the host is asked directly whether it has it ALREADY (before RUN)
//   3. the student presses RUN
//   4. the whole process tree is killed hard (SIGKILL equivalent)
//   5. the service comes back
//   6. a BRAND NEW browser context (empty localStorage) logs in again and
//      opens the same level - the program must be there
//
// Step 6 is the decisive one: a fresh context has no browser storage, so
// anything the editor shows can only have come from the server.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered, waitForEditor } from "./lib/ide-browser.mjs";

const ROOT = process.env.ICODE_ROOT
  ? process.env.ICODE_ROOT.replace(/[\\/]+$/, "")
  : fileURLToPath(new URL("..", import.meta.url));
const BASE = process.env.BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE || "http://127.0.0.1:8081";
const PHONE = process.env.PHONE || "13800000003";
const PASSWORD = process.env.PASSWORD || "IcodeDemo2026";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const STAMP = Math.random().toString(36).slice(2, 9);
const TEXT_CODE = "# RUN-after-save text " + STAMP;

const login = await fetch(`${BASE}/portal/login`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone: PHONE, password: PASSWORD }) });
if (!login.ok) { console.error("LOGIN FAILED", login.status, await login.text()); process.exit(1); }
const cookies = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get("set-cookie")];
const sid = cookies.join(";").match(/icode_local_sid=([^;]+)/)[1];
const cookieHeader = `icode_local_sid=${sid}`;
const me0 = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: cookieHeader } })).json();
const userId = me0.data.user.userId;
log("login ok", PHONE, "userId", userId);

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
const editorValue = (page) => page.evaluate(() => { try { return String(window.editor.getValue()); } catch (e) { return "ERR"; } });
const blockCount = (page) => page.evaluate(() => {
  try {
    const vm = document.getElementById("app").__vue__;
    const ws = vm.$store.state.Workspace;
    return ws.getTopBlocks(false).length;
  } catch (e) { return -1; }
});

async function hostDraft(gameId, mode, level) {
  const r = await (await fetch(`${IDE}/_local/codeDraft?gameId=${gameId}&mode=${mode}&levelId=${level}&userId=${userId}`)).json();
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
        if (await levelId(page) === n) { await page.waitForTimeout(2200); return true; }
      }
    }
    await page.evaluate(() => { const a = document.querySelector(".el-carousel__arrow--right"); if (a) a.click(); });
    await page.waitForTimeout(800);
  }
  return false;
}

async function pressRun(page) {
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.evaluate(() => { const b = document.getElementById("runCode"); if (b) b.click(); }).catch(() => {});
    await page.waitForTimeout(1200);
    const running = await page.evaluate(() => !!window._code_is_running);
    if (running) return true;
  }
  return false;
}

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok, detail }); log((ok ? "PASS " : "FAIL ") + name, detail == null ? "" : detail); };

const TEXT_GAME = "26117712";
const TEXT_MODE = "1";
const TEXT_LEVEL = 2;
const BLOCK_GAME = "24098701";
const BLOCK_MODE = "0";
const BLOCK_LEVEL = 1;

// ============================ phase 1: write, run, check the host ============
{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${TEXT_MODE}&game=${TEXT_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(7000);
  await gotoLevel(page, TEXT_LEVEL);
  log("text track: level =", await levelId(page));

  await waitForEditor(page);
  await page.evaluate((text) => {
    const ed = window.editor;
    ed.session.getDocument().setValue(text);
    ed.clearSelection();
  }, TEXT_CODE);
  await page.waitForTimeout(2600);

  const beforeRun = await hostDraft(TEXT_GAME, TEXT_MODE, TEXT_LEVEL);
  check("TEXT: host already has the program BEFORE the student pressed RUN",
    !!(beforeRun && typeof beforeRun.code === "string" && beforeRun.code.includes(STAMP)),
    beforeRun ? JSON.stringify(String(beforeRun.code).slice(0, 50)) : "(no record)");

  const ran = await pressRun(page);
  log("text track: RUN pressed =", ran);
  await page.waitForTimeout(2500);
  const afterRun = await hostDraft(TEXT_GAME, TEXT_MODE, TEXT_LEVEL);
  check("TEXT: host still has the program AFTER the student pressed RUN",
    !!(afterRun && typeof afterRun.code === "string" && afterRun.code.includes(STAMP)),
    afterRun ? JSON.stringify(String(afterRun.code).slice(0, 50)) : "(no record)");
  await browser.close();
}

{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${BLOCK_MODE}&game=${BLOCK_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(9000);
  await gotoLevel(page, BLOCK_LEVEL);
  log("blockly track: level =", await levelId(page), "blocks =", await blockCount(page));

  await page.evaluate(() => {
    const vm = document.getElementById("app").__vue__;
    const ws = vm.$store.state.Workspace;
    const b = ws.newBlock("dev_step");
    b.initSvg();
    b.moveBy(60, 40);
    b.render();
    ws.render();
  });
  await page.waitForTimeout(2600);
  const beforeRun = await hostDraft(BLOCK_GAME, BLOCK_MODE, BLOCK_LEVEL);
  check("BLOCKLY: host already has the blocks BEFORE the student pressed RUN",
    !!(beforeRun && typeof beforeRun.code === "string" && beforeRun.code.includes("dev_step")),
    beforeRun ? "stored " + String(beforeRun.code).length + " chars" : "(no record)");

  const ran = await pressRun(page);
  log("blockly track: RUN pressed =", ran);
  await page.waitForTimeout(2500);
  const afterRun = await hostDraft(BLOCK_GAME, BLOCK_MODE, BLOCK_LEVEL);
  check("BLOCKLY: host still has the blocks AFTER the student pressed RUN",
    !!(afterRun && typeof afterRun.code === "string" && afterRun.code.includes("dev_step")),
    afterRun ? "stored " + String(afterRun.code).length + " chars" : "(no record)");
  await browser.close();
}

// ============================ phase 2: hard kill the whole tree ============
{
  const pidFile = path.join(ROOT, "app", "data", "supervisor.pid");
  const pid = fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, "utf8").trim()) : 0;
  log("killing the whole process tree, supervisor pid", pid);
  if (pid) {
    await new Promise((res) => {
      const k = spawn("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
      k.on("exit", res); k.on("error", res);
    });
  }
  await new Promise((r) => setTimeout(r, 3000));
  let stillUp = false;
  try { await fetch(`${BASE}/portal`); stillUp = true; } catch { stillUp = false; }
  check("the service really went down", stillUp === false, "portal reachable = " + stillUp);

  const env = { ...process.env };
  env.ICODE_PORT = String(new URL(BASE).port || 8080);
  env.ICODE_IDE_PORT = String(new URL(IDE).port || 8081);
  const child = spawn(process.execPath, [path.join(ROOT, "app", "supervisor.js")], { cwd: ROOT, detached: true, stdio: "ignore", env });
  child.unref();
  let up = false;
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    try { const r2 = await fetch(`${BASE}/portal`); if (r2.status === 200) { up = true; break; } } catch { /* not yet */ }
  }
  check("the service came back", up, up ? "portal 200" : "no answer");
  if (!up) process.exit(1);
}

// ============================ phase 3: brand new browser session ============
{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${TEXT_MODE}&game=${TEXT_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(8000);
  const reached = await gotoLevel(page, TEXT_LEVEL);
  log("fresh session: reached text level", TEXT_LEVEL, "=", reached, "levelid =", await levelId(page));
  const v = await editorValue(page);
  check("TEXT: the editor shows the program again in a brand new browser (no localStorage)",
    String(v).includes(STAMP), JSON.stringify(String(v).slice(0, 60)));
  await browser.close();
}

{
  const { browser, page } = await openCtx();
  await page.goto(`${IDE}/?highLevel=1&mode=${BLOCK_MODE}&game=${BLOCK_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(9000);
  const reached = await gotoLevel(page, BLOCK_LEVEL);
  log("fresh session: reached blockly level", BLOCK_LEVEL, "=", reached, "levelid =", await levelId(page));
  const n = await blockCount(page);
  check("BLOCKLY: the blocks are back in a brand new browser (no localStorage)",
    n >= 1, "top blocks = " + n);
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log("\n### SAVE AFTER RUN + CRASH: " + (failed.length ? "FAIL" : "PASS"));
for (const c of checks) console.log("   " + (c.ok ? "PASS " : "FAIL ") + c.name + (c.detail ? "  " + c.detail : ""));
process.exit(failed.length ? 1 : 0);
