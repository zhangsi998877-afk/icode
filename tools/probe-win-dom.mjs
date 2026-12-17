import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";
const IDE = "http://127.0.0.1:8081", GAME = "26117711";
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx);
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(3500);
await page.evaluate(() => { const c = window.__stageComp; const fn = c && (c._postGameInfo || c.postGameInfo); fn && fn.call(c, 1, () => {}); });
for (let i = 0; i < 60; i++) { await page.waitForTimeout(400); if (await page.evaluate(() => [...document.querySelectorAll("*")].some(e => e.children.length === 0 && (e.textContent||"").trim() === "恭喜过关" && e.getBoundingClientRect().width > 10))) break; }
const info = await page.evaluate(() => {
  const leaf = [...document.querySelectorAll("*")].find(e => e.children.length === 0 && (e.textContent||"").trim() === "恭喜过关" && e.getBoundingClientRect().width > 10);
  if (!leaf) return { found: false };
  // climb to the outermost ancestor still on screen
  let root = leaf;
  while (root.parentElement && root.parentElement.getBoundingClientRect().width > 200) root = root.parentElement;
  const nodes = [root, ...root.querySelectorAll("*")].filter((e) => {
    const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
    return r.width > 4 && r.height > 4 && (e.childElementCount === 0 || cs.backgroundImage !== "none");
  }).map((e) => { const cs = getComputedStyle(e), r = e.getBoundingClientRect();
    return `${e.tagName}.${(e.className||"").toString().trim()} "${(e.childElementCount?"":(e.textContent||"").trim()).slice(0,24)}" ${Math.round(r.width)}x${Math.round(r.height)} color=${cs.color} bg=${cs.backgroundColor} img=${cs.backgroundImage==="none"?"-":"IMG"} op=${cs.opacity}`; });
  return { found: true, root: root.className, count: nodes.length, nodes };
});
console.log("ROOT:", info.root, "nodes:", info.count);
console.log((info.nodes || []).slice(0, 40).join("\n"));
await browser.close();
