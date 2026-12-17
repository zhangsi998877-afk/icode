// Live differential star test (v2).
// Same level, four different-performing solutions, each on a FRESH account so
// every run starts at level 1. Proves the star judge is live (performance
// based) and that it applies the exact online rule:
//   star = 1 + (curLine <= configLine) + (curSteps <= configSteps)   [isClear==1]
// It also checks that the level map renders the same number of gold stars.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { writeFileSync } from "node:fs";

const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const GAME = process.env.G || "26117712";
const LEVEL = Number(process.env.L || 1);
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// online rule, copied verbatim from calculateCurStar() in the byte-identical
// online engine file (ide-live/mirror/ide/static/game/src/project.js)
const onlineRule = (isClear, curLine, configLine, curSteps, configSteps) => {
  if (isClear !== 1) return 0;
  let s = 1;
  if (curLine <= configLine) s++;
  if (curSteps <= configSteps) s++;
  return s;
};

const SOLUTIONS = [
  { tag: "A-3star", code: "Dev.step(3)\nDev.step(-7)", note: "2 lines / 10 steps -> both thresholds met" },
  { tag: "B-steps-over", code: "Dev.step(4)\nDev.step(-8)", note: "2 lines / 12 steps -> step threshold broken only" },
  { tag: "C-lines-over", code: "Dev.step(2)\nDev.step(1)\nDev.step(-7)", note: "3 lines / 10 steps -> line threshold broken only" },
  { tag: "D-both-over", code: "Dev.step(2)\nDev.step(2)\nDev.step(-4)\nDev.step(-4)", note: "4 lines / 12 steps -> both thresholds broken" },
];

const browser = await launchIdeBrowser({ headless: true });
const results = [];

for (const sol of SOLUTIONS) {
  const phone = "137" + String(Date.now()).slice(-8) + String(Math.floor(Math.random() * 90) + 10);
  const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, password: "star1234", name: "星数验证", grade: 9, language: "python" }) });
  const rb = await reg.json();
  const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
  const userId = rb.data.userId;

  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 860 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(120000);
  await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 90000);
  await page.waitForTimeout(4000);

  await page.evaluate(() => {
    window.__starCap = []; window.__failCap = [];
    const am = window.adventureManager;
    if (!am) return;
    const ow = am.toFront_showPopboardWin.bind(am);
    am.toFront_showPopboardWin = (e) => { window.__starCap.push({ ...e }); return ow(e); };
    const of = am.toFront_showPopboardFail.bind(am);
    am.toFront_showPopboardFail = (e) => { window.__failCap.push({ ...e }); return of(e); };
  });

  const lvl = await page.evaluate(() => window.bridge.getCurrentLevelData().levelid);
  await page.evaluate((c) => { window.editor.setValue(c, "-1"); }, sol.code);
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById("runCode").click());

  let payload = null;
  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(400);
    payload = await page.evaluate(() => (window.__starCap || [])[0] || null);
    if (payload) break;
  }
  const fail = payload ? null : await page.evaluate(() => (window.__failCap || [])[0] || null);
  const p = (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}&userId=${userId}`)).json()).data.runs[`${GAME}::${userId}`];

  const row = { tag: sol.tag, note: sol.note, code: sol.code, userId, level: lvl, payload, failPayload: fail,
    savedStars: p && p.history ? p.history[String(LEVEL)] : undefined };
  if (payload) {
    row.observed = { curLine: payload.curLine, configLine: payload.configLine, curSteps: payload.curSteps, configSteps: payload.configSteps, star: payload.star };
    row.expectedByOnlineRule = onlineRule(1, payload.curLine, payload.configLine, payload.curSteps, payload.configSteps);
    row.ruleMatch = row.expectedByOnlineRule === payload.star;
  }
  results.push(row);
  log(sol.tag, "->", JSON.stringify(row.observed || { fail: !!fail }), "| savedStars=", row.savedStars, "| ruleMatch=", row.ruleMatch);

  if (payload) {
    // let the win dialog finish fading in, then capture it
    await page.waitForTimeout(2600);
    await page.screenshot({ path: `evidence/81-integrity/star-live-${sol.tag}-win.png` });

    // dismiss the dialog, open the level map and read the gold stars
    const dismissed = await page.evaluate(() => {
      const b = document.querySelector(".adoptLeftBtn");
      if (!b) return false;
      const r = b.getBoundingClientRect();
      b.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
      return true;
    });
    await page.waitForTimeout(2500);
    let mapStars = null;
    try {
      await page.locator("text=菜单").first().click({ timeout: 15000 });
      await page.waitForTimeout(3000);
      mapStars = await page.evaluate(() => {
        const chips = [...document.querySelectorAll(".el-carousel__item span.smalli")];
        const lit = chips.map((c) => {
          const is = [...c.querySelectorAll("i")];
          const on = is.filter((i) => {
            const cls = (i.className || "").toLowerCase();
            if (cls.includes("none")) return false;
            const bi = getComputedStyle(i).backgroundImage || "";
            const vis = getComputedStyle(i).visibility !== "hidden" && getComputedStyle(i).display !== "none";
            return vis && bi && bi !== "none";
          }).length;
          return { text: (c.textContent || "").trim(), total: is.length, lit: on };
        });
        return { chips: lit, level1: lit[0] || null };
      });
      await page.screenshot({ path: `evidence/81-integrity/star-live-${sol.tag}-map.png` });
    } catch (e) { log("  map read failed:", e.message.split("\n")[0]); }
    row.mapStars = mapStars;
    row.mapStarsMatch = mapStars && mapStars.level1 ? mapStars.level1.lit === payload.star : null;
    log("  map stars:", JSON.stringify(mapStars && mapStars.level1), "| match:", row.mapStarsMatch);
  }
  await ctx.close();
}

const stars = results.map(r => (r.observed && r.observed.star) ?? null);
const allMatch = results.every(r => r.ruleMatch === true);
const distinct = new Set(stars.filter(x => x !== null)).size;
const savedMatch = results.every(r => r.savedStars === undefined || (r.observed && r.savedStars === r.observed.star));
const mapMatch = results.every(r => r.mapStarsMatch === true);
const pass = allMatch && distinct >= 3 && savedMatch && mapMatch && results.every(r => r.payload);

writeFileSync("evidence/81-integrity/star-live-diff.json", JSON.stringify({
  gameId: GAME, level: LEVEL, rule: "star = 1 + (curLine<=configLine) + (curSteps<=configSteps), isClear==1",
  results, stars, distinctStarCounts: distinct, allRuleMatch: allMatch, savedStarsMatch: savedMatch, mapStarsMatch: mapMatch, pass
}, null, 1));
console.log("\n### LIVE STAR DIFFERENTIAL:", pass ? "PASS" : "FAIL");
console.log("    stars observed   :", JSON.stringify(stars));
console.log("    rule match (all) :", allMatch);
console.log("    saved == observed:", savedMatch);
console.log("    map == observed  :", mapMatch);
await browser.close();
process.exit(pass ? 0 : 1);
