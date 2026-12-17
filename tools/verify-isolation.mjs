// Per-account isolation of the practice state: cleared levels, stars and editor
// drafts must belong to the ACCOUNT, never to "the browser that happens to be
// open". Three identities are exercised:
//   A) session cookie only            (the normal path: portal -> IDE link)
//   B) account hand-off URL only      (IDE opened directly, no session cookie)
//   C) fully anonymous                (no account at all)
// plus the negative case: B must never see A's code.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";

const IDE = "http://127.0.0.1:8081";
const BASE = "http://127.0.0.1:8080";
const GAME = "26117712";
const stamp = Date.now();
let failures = 0;
const check = (ok, label, extra = "") => {
  if (!ok) failures++;
  console.log((ok ? "  PASS " : "  FAIL ") + label + (extra ? "  " + extra : ""));
};

async function reg(tag) {
  const phone = "137" + String(stamp).slice(-8) + (tag === "a" ? "1" : "2");
  const r = await fetch(`${BASE}/portal/register`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, password: "cls1234", name: "iso" + tag, grade: 9, language: "python" }),
  });
  const ck = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("set-cookie")];
  const sid = ck.join(";").match(/icode_local_sid=([^;]+)/)[1];
  const j = await r.json();
  return { phone, sid, userId: String(j.data.userId) };
}

async function openCtx(cookies) {
  const browser = await launchIdeBrowser({ headless: true });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 950 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  if (cookies && cookies.length) await ctx.addCookies(cookies);
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(90000);
  return { browser, page };
}

async function writeAndRun(page, marker) {
  await page.evaluate((m) => { window.editor.setValue(m, "-1"); }, marker);
  await page.waitForTimeout(500);
  await page.click("#runCode").catch(async () => { await page.evaluate(() => document.getElementById("runCode").click()); });
  await page.waitForTimeout(2500);
}

async function editorCode(page) {
  return page.evaluate(() => String(window.editor.getSession().getValue()));
}

const A = await reg("a"), B = await reg("b");
console.log("[iso] accounts A=" + A.userId + " B=" + B.userId);

// ---- 1. the portal must hand the account to the IDE -----------------------
const me = await (await fetch(`${BASE}/portal/me`, { headers: { cookie: `icode_local_sid=${A.sid}` } })).json();
const ideUrl = me.data && me.data.primary && me.data.primary.ideUrl;
check(!!ideUrl && ideUrl.includes("userId=" + A.userId), "portal hands ?userId= to the IDE", ideUrl || "(no ideUrl)");

// ---- 2. session-cookie path (A) ------------------------------------------
{
  const { browser, page } = await openCtx([{ name: "icode_local_sid", value: A.sid, domain: "127.0.0.1", path: "/" }]);
  await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026&userId=${A.userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  await writeAndRun(page, "# AAA-ISO-MARK");
  await browser.close();
  const d = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=1&userId=${A.userId}`)).json();
  check(String(d.data.code || "").includes("AAA-ISO-MARK"), "A (session cookie) draft is filed under account A");
}

// ---- 3. hand-off URL only, NO session cookie (IDE opened directly) --------
{
  const { browser, page } = await openCtx([]);
  await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026&userId=${A.userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  await writeAndRun(page, "# AAA-DIRECT-MARK");
  await browser.close();
  const d = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=1&userId=${A.userId}`)).json();
  check(String(d.data.code || "").includes("AAA-DIRECT-MARK"), "A (no session, hand-off URL) draft lands under account A");
}

// ---- 4. negative: account B must not see account A's code -----------------
{
  const { browser, page } = await openCtx([]);
  await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026&userId=${B.userId}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  const code = await editorCode(page);
  check(!code.includes("AAA-ISO-MARK") && !code.includes("AAA-DIRECT-MARK"), "B cannot see A's code");
  await browser.close();
}

// ---- 5. fully anonymous must not pollute anybody -------------------------
{
  const { browser, page } = await openCtx([]);
  await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  await writeAndRun(page, "# ANON-MARK");
  await browser.close();
  const a = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=1&userId=${A.userId}`)).json();
  const b = await (await fetch(`${IDE}/_local/codeDraft?gameId=${GAME}&mode=1&userId=${B.userId}`)).json();
  check(!String(a.data.code || "").includes("ANON-MARK"), "anonymous run does not overwrite A's draft");
  check(!String(b.data.code || "").includes("ANON-MARK"), "anonymous run does not overwrite B's draft");
  const runs = await (await fetch(`${IDE}/_local/progress?gameId=${GAME}`)).json();
  const anonKeys = Object.keys(runs.data.runs).filter((k) => k.includes("::anon:"));
  check(anonKeys.length > 0, "anonymous run is filed in its own anon bucket", anonKeys.join(","));
  check(!anonKeys.some((k) => k.endsWith("::" + A.userId) || k.endsWith("::" + B.userId)), "anon bucket is not a shared account bucket");
}

console.log(failures === 0 ? "ISOLATION PASS" : "ISOLATION FAIL (" + failures + ")");
process.exit(failures === 0 ? 0 : 1);