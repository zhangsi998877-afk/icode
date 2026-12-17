import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const stamp = Date.now();
async function reg(tag){
  const phone = "138" + String(stamp).slice(-8) + tag;
  const r = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, password: "cls1234", name: "draft"+tag, grade: 9, language: "python" }) });
  const ck = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("set-cookie")];
  const sid = ck.join(";").match(/icode_local_sid=([^;]+)/)[1];
  const j = await r.json();
  return { phone, sid, userId: j.data.userId };
}
async function openCtx(sid){
  const browser = await launchIdeBrowser({ headless: true });
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 950 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
  const page = await newIdePage(ctx);
  page.setDefaultTimeout(90000);
  return { browser, page };
}
const url = `${IDE}/?highLevel=1&mode=1&game=26117711&channel=learn_2026`;
const A = await reg("1"), B = await reg("2");
const MARK_A = "# AAA 我的代码MARK", MARK_B = "# BBB 另一个账号MARK";
try {
  // --- Account A: write code, click RUN (triggers bundle autosave -> server) ---
  let { browser, page } = await openCtx(A.sid);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  await page.evaluate((m)=>{ window.editor.setValue(m, "-1"); }, MARK_A);
  await page.waitForTimeout(500);
  await page.click("#runCode").catch(async()=>{ await page.evaluate(()=>document.getElementById("runCode").click()); });
  await page.waitForTimeout(2500);
  console.log("[A] wrote+ran. localStorage draft =", await page.evaluate(()=>localStorage.getItem("userAutoSaveCode")));
  // reload in the SAME session -> should restore from server
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  let code = await page.evaluate(()=>String(window.editor.getSession().getValue()));
  console.log("[A] after reload, code contains MARK_A:", code.includes("我的代码MARK"), "| code head:", JSON.stringify(code.split("\n").filter(l=>l.includes("MARK")).join("")));
  await browser.close();

  // --- Account B: same track/level must NOT see A's code ---
  ({ browser, page } = await openCtx(B.sid));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  code = await page.evaluate(()=>String(window.editor.getSession().getValue()));
  console.log("[B] fresh account sees MARK_A?", code.includes("我的代码MARK"), "(want false)");
  // B writes its own code + run
  await page.evaluate((m)=>{ window.editor.setValue(m, "-1"); }, MARK_B);
  await page.waitForTimeout(400);
  await page.click("#runCode").catch(async()=>{ await page.evaluate(()=>document.getElementById("runCode").click()); });
  await page.waitForTimeout(2000);
  await browser.close();

  // --- Re-open A in a FRESH browser (new process/context) -> server restore ---
  ({ browser, page } = await openCtx(A.sid));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(6000);
  code = await page.evaluate(()=>String(window.editor.getSession().getValue()));
  console.log("[A] NEW browser session, code contains MARK_A:", code.includes("我的代码MARK"));
  console.log("[A] NEW browser, does NOT contain MARK_B:", !code.includes("另一个账号MARK"));
  await browser.close();
} finally { console.log("A.userId="+A.userId+" B.userId="+B.userId); }
