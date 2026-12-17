// The classroom path, end to end, over the LAN address:
//   register -> login form -> 学习平台 home -> 进入活动 -> IDE -> edit + RUN
// Everything must stay on the LAN host, and the progress must be filed under
// THAT account - not under an anonymous bucket.
//
// Cookies are host-scoped, so this is exactly where the old fixed-IDE-origin
// build lost the session and filed the run under "local".
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";

const LAN = process.env.LAN_HOST || "http://192.168.1.2:8080";
const IDE = LAN.replace(":8080", ":8081");
const GAME = "26117712";
const stamp = Date.now();
let failures = 0;
const check = (ok, label, extra = "") => {
  if (!ok) failures++;
  console.log((ok ? "  PASS " : "  FAIL ") + label + (extra ? "  " + extra : ""));
};

const phone = "134" + String(stamp).slice(-8) + "1";
const pw = "cls1234";
const reg = await fetch(`${LAN}/portal/register`, {
  method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: pw, name: "lanT", grade: 9, language: "python" }),
});
const regJson = await reg.json();
const userId = String(regJson.data.userId);
console.log("[lan] registered over LAN host, userId=" + userId + " host=" + LAN);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 950 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);

const external = [];
page.on("request", (r) => {
  const u = r.url();
  if (!/^https?:\/\/(127\.0\.0\.1|localhost|192\.168\.\d+\.\d+|ide\.icode\.org\.cn):(8080|8081|80)\//.test(u)
    && !/^(data|blob|about):/.test(u)) external.push(u);
});

await page.goto(`${LAN}/learn_2026/login`, { waitUntil: "domcontentloaded", timeout: 90000 });
await page.waitForSelector("input.el-input__inner", { timeout: 60000 });
const ins = await page.$$("input.el-input__inner");
await ins[0].fill(phone);
await ins[1].fill(pw);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click({ timeout: 60000 });
await page.waitForURL(/userIndex/, { timeout: 60000 });
await page.waitForTimeout(2500);
const home = (await page.evaluate(() => document.body.innerText || "")).replace(/\s+/g, " ");
check(home.includes("进入活动"), "学习平台 home shows 进入活动", home.slice(0, 90));

await page.locator("text=进入活动").first().click({ timeout: 30000 });
await page.waitForURL(/8081/, { timeout: 60000 });
check(page.url().includes("192.168.1.2:8081"), "IDE opened on the SAME host the student used", page.url());

let inGame = false;
for (let i = 0; i < 60; i++) { await page.waitForTimeout(500); if (await page.evaluate(() => window._inGame === true)) { inGame = true; break; } }
check(inGame, "IDE entered the level view");

await page.evaluate(() => { window.editor.setValue("# LAN-PATH-MARK", "-1"); });
await page.waitForTimeout(400);
await page.click("#runCode").catch(async () => { await page.evaluate(() => document.getElementById("runCode").click()); });
await page.waitForTimeout(2500);

const draft = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=1&userId=${userId}`)).json();
check(String(draft.data.code || "").includes("LAN-PATH-MARK"), "editor draft filed under the account", "userKey=" + draft.data.userKey);

const runs = await (await fetch(`${IDE}/_local/progress?gameId=${GAME}`)).json();
check(!!runs.data.runs[GAME + "::" + userId], "run state filed under the account key", GAME + "::" + userId);
const leaked = Object.keys(runs.data.runs).filter((k) => k.includes("::anon:") || k.endsWith("::local"));
check(!leaked.includes(GAME + "::" + userId), "the account did not fall back to an anonymous bucket");

const me = await (await fetch(`${LAN}/portal/me`, { headers: { cookie: `icode_local_sid=${reg.headers.getSetCookie()[0].match(/icode_local_sid=([^;]+)/)[1]}` } })).json();
check(me.data && String(me.data.user.userId) === userId, "portal session still maps to the account");
check(String(me.data.primary.ideUrl).includes("192.168.1.2:8081"), "portal hands a LAN-side IDE URL", me.data.primary.ideUrl);

check(external.length === 0, "no external (online) request during the whole flow", external.slice(0, 3).join(" | "));

await browser.close();
console.log(failures === 0 ? "LAN PATH PASS" : "LAN PATH FAIL (" + failures + ")");
process.exit(failures === 0 ? 0 : 1);