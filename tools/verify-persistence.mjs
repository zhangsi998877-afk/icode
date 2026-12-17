// Proves that a student's data survives a full server restart.
//
// The classroom machine gets rebooted, the supervisor is killed, the process
// tree dies hard (SIGKILL equivalent, not a graceful shutdown) - and after the
// server comes back the student must still be:
//   - logged in (the session cookie survived)
//   - on the same level
//   - holding the same stars and cleared levels
//   - holding the same program in the editor, per level
//
// Nothing but an explicit "clear the database" action may lose this data.
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered, waitForEditor } from "./lib/ide-browser.mjs";

// ROOT is the deployment whose data directory and supervisor are under test.
// It defaults to the repository this script lives in, but ICODE_ROOT lets the
// same check run against another deployment (e.g. a zip that was unpacked to
// another folder and started on other ports).
const ROOT = process.env.ICODE_ROOT
  ? process.env.ICODE_ROOT.replace(/[\\/]+$/, "")
  : fileURLToPath(new URL("..", import.meta.url));
const BASE = process.env.BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE || "http://127.0.0.1:8081";
const PHONE = process.env.PHONE || "13800000003";
const PASSWORD = process.env.PASSWORD || "IcodeDemo2026";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const CODE_L1 = "# 持久化 L1 " + Math.random().toString(36).slice(2, 8);
const CODE_L4 = "# 持久化 L4 " + Math.random().toString(36).slice(2, 8);

// ---------------------------------------------------------------- login
const login = await fetch(`${BASE}/portal/login`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone: PHONE, password: PASSWORD }) });
if (!login.ok) { console.error("LOGIN FAILED", login.status, await login.text()); process.exit(1); }
const cookies = login.headers.getSetCookie ? login.headers.getSetCookie() : [login.headers.get("set-cookie")];
const sid = cookies.join(";").match(/icode_local_sid=([^;]+)/)[1];
const cookieHeader = `icode_local_sid=${sid}`;
const me0 = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: cookieHeader } })).json();
const userId = me0.data.user.userId;
const primary = me0.data.primary;
const GAME = primary.gameId;
const MODE = primary.mode;
log("login ok", PHONE, "userId", userId, "track", GAME, "mode", MODE);

const ideUrl = primary.ideUrl.replace(/^https?:\/\/[^/]+/, IDE).replace(/&amp;/g, "&");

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
  await waitForEditor(page);
  await page.evaluate((text) => {
    const ed = window.editor;
    ed.session.getDocument().setValue(text);
    ed.clearSelection();
  }, code);
  await page.waitForTimeout(400);
}

async function hostDraft(level) {
  const r = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=${MODE}&levelId=${level}&userId=${userId}`)).json();
  return r && r.data ? r.data : null;
}

async function progressOf() {
  const me = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: cookieHeader } })).json();
  return me && me.data ? (me.data.progress && me.data.progress[GAME]) || null : null;
}

// =============================================== phase 1: create state
let before = null;
{
  const { browser, page } = await openCtx();
  await page.goto(ideUrl, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  // The IDE reopens on the level the student left last time, so always go to
  // a known level before writing - otherwise the test would measure whatever
  // level the previous run happened to stop on.
  const atL1 = await gotoLevel(page, 1);
  log("phase1) level", await levelId(page), "(moved to level 1:", atL1, ")");
  await page.waitForTimeout(1200);

  // earn a star: press RUN, then drive the game's own win handler
  await typeCode(page, "Dev.step(1)\n" + CODE_L1);
  for (let attempt = 0; attempt < 3; attempt++) {
    await page.evaluate(() => document.getElementById("runCode").click()).catch(() => {});
    let running = false;
    for (let i = 0; i < 40; i++) { await page.waitForTimeout(150); if (await page.evaluate(() => !!window._code_is_running)) { running = true; break; } }
    if (running) break;
  }
  await page.evaluate(() => {
    try {
      window._code_is_running = true;
      const scene = cc.director.getScene(); let main = null;
      const walk = (n) => { for (const c of n._components || []) if (typeof c.enterStage === "function") main = c; for (const ch of n.children || []) walk(ch); };
      walk(scene);
      if (main && typeof main._onWin === "function") main._onWin();
    } catch (e) {}
  });
  await page.waitForTimeout(3500);
  await page.evaluate(() => { const b = document.querySelector("#stopCode"); if (b) b.click(); });
  await page.waitForTimeout(800);
  log("phase1) progress after win:", JSON.stringify(await progressOf()));

  // a program in a second level, to prove drafts are per level
  const ok4 = await gotoLevel(page, 4);
  log("phase1) moved to level 4 =", ok4);
  await typeCode(page, CODE_L4);
  await page.waitForTimeout(2200);
  await browser.close();

  before = {
    progress: await progressOf(),
    draft1: await hostDraft(1),
    draft4: await hostDraft(4),
    level: 4,
  };
  log("phase1) snapshot progress:", JSON.stringify(before.progress));
  log("phase1) snapshot draft L1:", JSON.stringify(before.draft1).slice(0, 120));
  log("phase1) snapshot draft L4:", JSON.stringify(before.draft4).slice(0, 120));
}

// =============================================== phase 2: hard restart
{
  const pidFile = `${ROOT}/app/data/supervisor.pid`;
  const pid = fs.existsSync(pidFile) ? Number(fs.readFileSync(pidFile, "utf8").trim()) : 0;
  log("phase2) supervisor pid", pid, "- killing the whole process tree hard");
  if (pid) {
    await new Promise((res) => {
      const k = spawn("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
      k.on("exit", res);
      k.on("error", res);
    });
  }
  await new Promise((r) => setTimeout(r, 3000));
  // prove the ports are really gone
  let stillUp = false;
  try { await fetch(`${BASE}/portal`); stillUp = true; } catch { stillUp = false; }
  log("phase2) portal reachable after kill:", stillUp, "(want false)");

  log("phase2) starting a fresh supervisor");
  // The new supervisor has to come up on the SAME ports as the deployment
  // under test - otherwise it would try to bind the default 8080/8081 and
  // fight with whatever already owns them.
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
  log("phase2) portal back up:", up);
  if (!up) { console.log("\n### PERSISTENCE: FAIL (server did not come back)"); process.exit(1); }
}

// =============================================== phase 3: verify
const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok, detail }); log((ok ? "PASS " : "FAIL ") + name, detail == null ? "" : detail); };

{
  // the very same session cookie must still be logged in
  const me = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: cookieHeader } })).json();
  const stillIn = !!(me && me.data && me.data.user);
  check("the session survived the restart (student is not logged out)", stillIn, stillIn ? me.data.user.name : JSON.stringify(me).slice(0, 120));

  const prog = await progressOf();
  check("stars and cleared levels are identical after the restart",
    JSON.stringify(prog) === JSON.stringify(before.progress),
    JSON.stringify(prog));

  const d1 = await hostDraft(1);
  const d4 = await hostDraft(4);
  check("the program of level 1 is still there", !!(d1 && d1.code && d1.code.includes(CODE_L1)), d1 && String(d1.code).slice(0, 60));
  check("the program of level 4 is still there", !!(d4 && d4.code && d4.code.includes(CODE_L4)), d4 && String(d4.code).slice(0, 60));

  // the IDE must reopen on the same level
  const { browser, page } = await openCtx();
  await page.goto(ideUrl, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(7000);
  const lvl = await levelId(page);
  check("the IDE reopens on the same level", lvl === before.level, "levelid=" + lvl + " (was " + before.level + ")");
  const v = await editorValue(page);
  check("the editor shows the student program again", String(v).includes(CODE_L4), String(v).slice(0, 60));
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log("\n### PERSISTENCE ACROSS RESTART: " + (failed.length ? "FAIL" : "PASS"));
for (const c of checks) console.log("   " + (c.ok ? "PASS " : "FAIL ") + c.name + (c.detail ? "  " + c.detail : ""));
if (failed.length) process.exit(1);
