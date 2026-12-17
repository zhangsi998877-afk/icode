// A full state audit: EVERYTHING that belongs to one student must survive a
// hard crash of the whole process tree.
//
// The classroom bug that started all this was "the program in the level was
// empty". The teacher then asked the wider question: is anything ELSE lost?
// So this test does not look at one field - it takes a complete snapshot of
// one account (from the server API and from the IDE), kills the service
// hard, and compares the snapshot field by field.
//
//   node tools/verify-state-persists.mjs
//   node tools/verify-state-persists.mjs --root "D:\icode" --base http://127.0.0.1:9090 --ide http://127.0.0.1:9091
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered, waitForEditor } from "./lib/ide-browser.mjs";

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const ROOT = path.resolve(arg("--root", fileURLToPath(new URL("..", import.meta.url))));
const BASE = arg("--base", process.env.BASE || "http://127.0.0.1:8080");
const IDE = arg("--ide", process.env.IDE || "http://127.0.0.1:8081");
const PHONE = process.env.PHONE || "13800000003";
const PASSWORD = process.env.PASSWORD || "IcodeDemo2026";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const STAMP = Math.random().toString(36).slice(2, 9);
const TEXT_CODE = "# 状态审计 text " + STAMP;

const TEXT_GAME = "26117712";
const TEXT_MODE = "1";
const TEXT_LEVEL = 2;
const BLOCK_GAME = "24098701";
const BLOCK_MODE = "0";
const BLOCK_LEVEL = 1;

let cookieHeader = "";

async function login() {
  const res = await fetch(`${BASE}/portal/login`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone: PHONE, password: PASSWORD }) });
  if (!res.ok) throw new Error("login failed " + res.status);
  const cookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")];
  const sid = cookies.join(";").match(/icode_local_sid=([^;]+)/)[1];
  cookieHeader = `icode_local_sid=${sid}`;
  return sid;
}

async function hostDraft(gameId, mode, level, userId) {
  const r = await (await fetch(`${IDE}/_local/codeDraft?gameId=${gameId}&mode=${mode}&levelId=${level}&userId=${userId}`)).json();
  return r && r.data ? r.data : null;
}

// Everything the server knows about one account.
async function snapshot(userId) {
  const H = { cookie: cookieHeader };
  const me = await (await fetch(`${BASE}/portal/me`, { headers: H })).json();
  const cat = await (await fetch(`${BASE}/portal/catalog`, { headers: H })).json();
  const primaryGame = me.data.primary.gameId;
  const allTracks = cat.data.groups.flatMap((g) => g.tracks || []);
  const track = allTracks.find((t) => t.gameId === primaryGame);
  const rt = JSON.parse(fs.readFileSync(path.join(ROOT, "app", "data", "runtime.json"), "utf8"));
  const row = (rt.users || []).find((u) => String(u.userId) === String(userId)) || null;
  const eu = (rt.eventUsers || []).filter((u) => String(u.userId) === String(userId));
  return {
    account: row ? { userId: row.userId, name: row.firstName, mobile: row.mobile, account: row.account, practiceGroup: row.practiceGroup, language: row.language } : null,
    groupAssignment: eu.map((u) => ({ userId: u.userId, gameId: u.gameId, eventId: u.eventId, competeType: u.competeType, confirmed: u.confirmed })),
    primary: { gameId: me.data.primary.gameId, mode: me.data.primary.mode },
    meProgress: (me.data.progress || {})[primaryGame] || null,
    catalogProgress: track ? track.progress : null,
    groupDoneLevels: cat.data.groups.map((g) => g.doneLevels),
    textDraft: await hostDraft(TEXT_GAME, TEXT_MODE, TEXT_LEVEL, userId),
    blockDraft: await hostDraft(BLOCK_GAME, BLOCK_MODE, BLOCK_LEVEL, userId),
  };
}

// The volatile bits (timestamps) must not be part of the comparison.
function stable(s) {
  const c = JSON.parse(JSON.stringify(s));
  if (c.textDraft) delete c.textDraft.updatedAt;
  if (c.blockDraft) delete c.blockDraft.updatedAt;
  return c;
}

async function openCtx(sid) {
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

async function gotoLevel(page, n) {
  for (let attempt = 0; attempt < 4; attempt++) {
    await page.evaluate(() => { const b = document.querySelector("#stopCode"); if (b) b.click(); });
    await page.waitForTimeout(400);
    await page.evaluate((t) => {
      const all = [...document.querySelectorAll("*")].filter((e) => (e.textContent || "").includes(t) && e.getBoundingClientRect().width > 0);
      const inner = all.filter((e) => ![...e.querySelectorAll("*")].some((c) => (c.textContent || "").includes(t) && c.getBoundingClientRect().width > 0));
      if (inner[0]) inner[0].click();
    }, "菜单").catch(() => {});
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

const checks = [];
const check = (name, ok, detail) => { checks.push({ name, ok, detail }); log((ok ? "PASS " : "FAIL ") + name, detail == null ? "" : detail); };

// ============================ phase 1: create state ========================
const sid = await login();
const me0 = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: cookieHeader } })).json();
const userId = me0.data.user.userId;
log("login ok", PHONE, "userId", userId);

{
  const { browser, page } = await openCtx(sid);
  await page.goto(`${IDE}/?highLevel=1&mode=${TEXT_MODE}&game=${TEXT_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(7000);
  await gotoLevel(page, TEXT_LEVEL);
  await waitForEditor(page);
  await page.evaluate((text) => {
    const ed = window.editor;
    ed.session.getDocument().setValue(text);
    ed.clearSelection();
  }, TEXT_CODE);
  await page.waitForTimeout(2600);
  log("text track: code written on level", await levelId(page));
  await browser.close();
}

{
  const { browser, page } = await openCtx(sid);
  await page.goto(`${IDE}/?highLevel=1&mode=${BLOCK_MODE}&game=${BLOCK_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(9000);
  await gotoLevel(page, BLOCK_LEVEL);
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
  log("blockly track: block placed on level", await levelId(page));
  await browser.close();
}

const before = stable(await snapshot(userId));
log("snapshot taken");

// ============================ phase 2: hard kill ===========================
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

// ============================ phase 3: compare everything ==================
{
  // The session cookie must still work - the student is not logged out.
  const me = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: cookieHeader } })).json();
  check("the session survived (the student is still logged in)",
    !!(me && me.data && me.data.user), me && me.data && me.data.user ? me.data.user.firstName : "(logged out)");

  const after = stable(await snapshot(userId));
  const fields = ["account", "groupAssignment", "primary", "meProgress", "catalogProgress", "groupDoneLevels", "textDraft", "blockDraft"];
  for (const f of fields) {
    const a = JSON.stringify(before[f]);
    const b = JSON.stringify(after[f]);
    check("state survived: " + f, a === b, a === b ? "" : "before=" + a + " after=" + b);
  }

  // The IDE must reopen on the level the student left, with the program.
  const { browser, page } = await openCtx(sid);
  await page.goto(`${IDE}/?highLevel=1&mode=${TEXT_MODE}&game=${TEXT_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(8000);
  await gotoLevel(page, TEXT_LEVEL);
  const v = await editorValue(page);
  check("the editor shows the program again (fresh browser, no localStorage)",
    String(v).includes(STAMP), JSON.stringify(String(v).slice(0, 60)));
  await browser.close();
}

{
  const { browser, page } = await openCtx(sid);
  await page.goto(`${IDE}/?highLevel=1&mode=${BLOCK_MODE}&game=${BLOCK_GAME}&channel=learn_2026&userId=${userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(9000);
  await gotoLevel(page, BLOCK_LEVEL);
  const n = await blockCount(page);
  check("the blocks are back (fresh browser, no localStorage)", n >= 1, "top blocks = " + n);
  await browser.close();
}

const failed = checks.filter((c) => !c.ok);
console.log("\n### FULL STATE PERSISTENCE: " + (failed.length ? "FAIL" : "PASS"));
for (const c of checks) console.log("   " + (c.ok ? "PASS " : "FAIL ") + c.name + (c.detail ? "  " + c.detail : ""));
process.exit(failed.length ? 1 : 0);
