// Batch verification: log in once, then render every learn_2026 track in the local IDE mirror.
// Tracks: mode 0 graphical (26117701/02), mode 1 Python (26117711/12), mode 2 C++ (26117721/22).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "evidence", "51-all-tracks");
const BASE = "http://127.0.0.1:8080";
const IDE = process.env.LOCAL_IDE_BASE || "http://127.0.0.1:8081";
mkdirSync(OUT, { recursive: true });

const TRACKS = [
  { mode: 0, game: "26117701", name: "图形化小低组" },
  { mode: 0, game: "26117702", name: "图形化小高组" },
  { mode: 1, game: "26117711", name: "Python小高组" },
  { mode: 1, game: "26117712", name: "Python中学组" },
  { mode: 2, game: "26117721", name: "C++小学组" },
  { mode: 2, game: "26117722", name: "C++中学组" },
];

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await ctx.newPage();
page.setDefaultTimeout(180000);

log("login…");
await page.goto(`${BASE}/learn_2026/login`, { waitUntil: "domcontentloaded", timeout: 180000 });
await page.waitForSelector("input.el-input__inner", { timeout: 180000 });
const inputs = await page.$$("input.el-input__inner");
await inputs[0].fill(process.env.ICODE_ACCT);
await inputs[1].fill(process.env.ICODE_PW);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click({ timeout: 60000 });
await page.waitForURL(/userIndex/, { timeout: 120000 });
log("logged in");

const results = [];
for (const t of TRACKS) {
  const external = [];
  const onReq = (r) => { const u = r.url(); if (/^https?:\/\//.test(u) && !u.startsWith(BASE) && !u.startsWith(IDE) && !/^(data|blob):/.test(u)) external.push(u); };
  page.on("request", onReq);
  const url = `${IDE}/?highLevel=1&mode=${t.mode}&game=${t.game}&channel=learn_2026`;
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 });
  const rendered = await waitForLevelRendered(page, 120000);
  await page.waitForFunction(() => {
    const m = document.getElementById("icode-html-loading");
    const hidden = !m || getComputedStyle(m).display === "none" || getComputedStyle(m).opacity === "0";
    return hidden && window.__icodeLoader && window.__icodeLoader.percent >= 100;
  }, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3500);
  const st = await page.evaluate(() => {
    const m = document.getElementById("icode-html-loading");
    const c = document.querySelector("canvas");
    return {
      title: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 90),
      level: ((document.body.innerText || "").match(/\d+\s*\/\s*120/) || [null])[0],
      canvas: c ? c.width + "x" + c.height : null,
      maskHidden: !m || getComputedStyle(m).display === "none",
      loaderPercent: window.__icodeLoader ? window.__icodeLoader.percent : null,
    };
  });
  const shot = join(OUT, `track-${t.mode}-${t.game}.png`);
  await page.screenshot({ path: shot });
  page.off("request", onReq);
  const pass = rendered && st.maskHidden && external.length === 0;
  results.push({ ...t, pass, rendered, external: [...new Set(external)], ...st, shot });
  log(`${pass ? "PASS" : "FAIL"}  mode=${t.mode} game=${t.game} ${t.name}  level=${st.level} canvas=${st.canvas} pct=${st.loaderPercent} ext=${external.length}`);
}

writeFileSync(join(OUT, "all-tracks.json"), JSON.stringify(results, null, 1));
log("=== summary ===");
for (const r of results) log(`  ${r.pass ? "PASS" : "FAIL"}  ${r.name} (mode ${r.mode}/${r.game})`);
log(results.every((r) => r.pass) ? "ALL PASS" : "SOME FAILED");
await browser.close();
