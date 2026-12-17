// Proves the complete NEW-student journey in a real browser, fully offline:
//   register (phone+password, no SMS/verification) -> auto group assigned
//   -> portal home renders that group + every track -> click "开始训练"
//   -> the IDE mirror opens on the assigned track and the level actually renders
//   -> fire the game's own win animation -> encrypted updateGameInfo submit
//   -> progress advances -> back in the portal the star/level shows up.
// It records every non-local request so "works offline" is measured, not assumed.
//
// Usage: node tools/verify-portal.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "evidence", "69-portal");
mkdirSync(OUT, { recursive: true });
// Ports are overridable so this end-to-end check can be pointed at a second deployment
// (e.g. a clone started on 7080/7081 via ICODE_PORT/ICODE_IDE_PORT) and prove it too.
const BASE = process.env.BASE || "http://127.0.0.1:8080", IDE = process.env.IDE || "http://127.0.0.1:8081";
// Unique phone per run so repeated verification never collides with an earlier account.
const PHONE = process.env.VERIFY_PHONE || ("139" + String(Date.now()).slice(-8));
const PASSWORD = "verify1234";
const NAME = "端到端学员";
const GRADE = 9, LANGUAGE = "python"; // Python so the Ace/turnLeft clear flow applies
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null, hasTouch: true });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);

const external = new Set();
const isLocalHost = (h) => h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h === "::1" || /^127\./.test(h) || /^192\.168\./.test(h) || /^10\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h);
const watch = (p, tag) => p.on("request", (r) => {
  const u = r.url();
  if (/^(data|blob|about|chrome|devtools):/.test(u)) return;
  let host = null; try { host = new URL(u).hostname; } catch {}
  if (host && isLocalHost(host)) return;          // served by this machine (loopback or LAN IP)
  if (u.startsWith(BASE) || u.startsWith(IDE)) return;
  external.add(tag + " " + u);
});

const page = await ctx.newPage();
page.setDefaultTimeout(120000);
watch(page, "portal");
const submitLens = [];
const watchSubmits = (p) => p.on("request", (r) => { if (r.url().includes("updateGameInfo")) submitLens.push((r.postData() || "").length); });

log("1) open portal (default /)");
await page.goto(BASE + "/", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForSelector(".auth .tabs", { timeout: 30000 });

log("2) register via UI (no verification):", PHONE);
await page.click('.tabs button[data-mode="register"]');
await page.fill('input[name="phone"]', PHONE);
await page.fill('input[name="password"]', PASSWORD);
await page.fill('input[name="name"]', NAME);
await page.selectOption('select[name="grade"]', String(GRADE));
await page.selectOption('select[name="language"]', LANGUAGE);
await page.click("form#authForm .btn");
await page.waitForSelector("header.top", { timeout: 30000 });
const who = (await page.textContent(".who")).replace(/\s+/g, " ").trim();
const groupPill = (await page.textContent('.pill:has-text("我的组别")')).replace(/\s+/g, " ").trim();
const userId = await page.evaluate(() => fetch("/portal/me").then((r) => r.json()).then((j) => j.data.user.userId));
log("   logged in:", who, "|", groupPill, "| userId=", userId);

const cards = await page.$$eval(".card", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
log("3) dashboard renders group cards:", cards.length);

log("4) click primary 开始训练 -> IDE popup");
const cta = await page.$(".hero-card .cta[data-open]");
if (!cta) throw new Error("primary CTA not found");
const primaryGameId = await cta.getAttribute("data-open");
const [idePage] = await Promise.all([ctx.waitForEvent("page"), cta.click()]);
idePage.setDefaultTimeout(180000);
watch(idePage, "ide");
watchSubmits(idePage);
await idePage.waitForLoadState("domcontentloaded");
log("   IDE url:", idePage.url());

let inGame = false;
for (let i = 0; i < 120; i++) { await idePage.waitForTimeout(500); if (await idePage.evaluate(() => window._inGame === true)) { inGame = true; break; } }
const header = await idePage.evaluate(() => ((document.body.innerText || "").replace(/\s+/g, " ").match(/(\d+)\s*\/\s*(\d+)/) || [])[0]);
log("5) IDE level rendered: inGame=", inGame, "header=", header);
if (!inGame) throw new Error("IDE level did not render offline");

// The encrypted win submit is gated on an active run, so engage the editor the way a
// student does: put a real program in the Ace editor and press the real RUN button.
const PROGRAM = Array.from({ length: 40 }, () => "Dev.turnLeft()").join("\n");
let running = false;
await idePage.evaluate((c) => { try { window.editor.setValue(c, "-1"); } catch (e) {} }, PROGRAM);
for (let attempt = 0; attempt < 3 && !running; attempt++) {
  await idePage.evaluate(() => document.getElementById("runCode").click()).catch(() => {});
  for (let i = 0; i < 40; i++) { await idePage.waitForTimeout(150); if (await idePage.evaluate(() => !!window._code_is_running)) { running = true; break; } }
}
log("   RUN engaged:", running);

const wired = await idePage.evaluate(() => {
  const scene = cc.director.getScene(); let qi = null;
  const walk = (n) => { for (const c of n._components || []) if (Array.isArray(c.targets) && typeof c.playWinAnimation === "function") qi = c; for (const ch of n.children) walk(ch); };
  walk(scene); window.__qi = qi; return !!qi;
});
log("6) win handler present:", wired);
if (wired) await idePage.evaluate(() => {
  // Drive the game's own win handler (the onWin listener the qiqi calls) with the run flag
  // pinned, exactly as a live execution holds it, so the encrypted isClear=1 submit fires.
  try {
    window._code_is_running = true;
    const scene = cc.director.getScene(); let main = null;
    const walk = (n) => { for (const c of n._components || []) if (typeof c.enterStage === "function") main = c; for (const ch of n.children || []) walk(ch); };
    walk(scene);
    if (main && typeof main._onWin === "function") main._onWin();
    else window.__qi.playWinAnimation();
  } catch (e) {}
});
await idePage.waitForTimeout(3500);
await idePage.screenshot({ path: join(OUT, "ide-cleared.png") });

log("7) back to portal, reload, confirm progress for this student");
await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
await page.waitForSelector("header.top", { timeout: 30000 });
const me = await page.evaluate(() => fetch("/portal/me").then((r) => r.json()));
const prog = me.data.progress?.[primaryGameId] || null;
const portalText = (await page.textContent(".wrap")).replace(/\s+/g, " ");
const externalList = [...external];
const result = {
  phone: PHONE, name: NAME, group: groupPill, userId, primaryGameId,
  inGame, header, wired, running, submitCount: submitLens.length,
  progress: prog,
  portalShowsProgress: /已通关\s*[1-9]/.test(portalText) || /星星\s*[1-9]/.test(portalText),
  external: externalList,
  pass: inGame && running && wired && externalList.length === 0 && !!prog && prog.doneCount >= 1,
};
writeFileSync(join(OUT, "portal.json"), JSON.stringify(result, null, 1));
log("submit(updateGameInfo) count:", submitLens.length, "external requests:", externalList.length);
log("progress after clear:", JSON.stringify(prog));
log("portal shows progress:", result.portalShowsProgress);
if (externalList.length) externalList.slice(0, 8).forEach((u) => log("   !", u.slice(0, 140)));
log(result.pass ? "PORTAL E2E PASS" : "PORTAL E2E FAIL");
await browser.close();
process.exit(result.pass ? 0 : 1);
