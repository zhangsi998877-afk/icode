// Focused check: is the mode-2 (Python/Mars) Blockly editor genuinely usable
// even though its mars_*.png toolbox icons 404 (unrecoverable art layer)?
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { launchIdeBrowser, newIdePage, waitForLevelRendered, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const OUT = join(process.cwd(), "evidence");
mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8080";
const IDE_BASE = "http://127.0.0.1:8081";
const GAME = "26117721";
const USERID = process.env.ICODE_USERID || "9000003";

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: null });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);

const miss = [];
await ctx.route("**/*", (route) => {
  const u = route.request().url();
  let host = null; try { host = new URL(u).hostname; } catch {}
  const local = u.startsWith(BASE) || u.startsWith(IDE_BASE) || /^127\.|^192\.168\.|^10\.|^localhost/.test(host || "");
  if (local) return route.continue();
  miss.push(u); return route.abort("blockedbyclient");
});

const page = await newIdePage(ctx);
const failed = [];
page.on("response", (r) => { if (r.status() >= 400) failed.push(r.status() + " " + r.url().replace(IDE_BASE, "")); });

await page.goto(`${BASE}/learn_2026/login`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("input.el-input__inner");
const inputs = await page.$$("input.el-input__inner");
await inputs[0].fill(process.env.ICODE_ACCT);
await inputs[1].fill(process.env.ICODE_PW);
await page.locator("button.up", { hasText: /^(登录|Login|Sign in)$/i }).last().click();
await page.waitForURL(/userIndex/, { timeout: 120000 });
await page.waitForTimeout(2000);

await (await fetch(`${IDE_BASE}/_local/level?gameId=${GAME}&level=1&userId=${USERID}`)).json();
await page.goto(`${IDE_BASE}/?gameId=${GAME}`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page);
await page.waitForTimeout(4000);

const info = await page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const cats = [...document.querySelectorAll(".blocklyTreeLabel, .blocklyToolboxCategoryText, .blocklyFlyoutLabelText")]
    .filter(vis).map((e) => (e.textContent || "").trim()).filter(Boolean);
  const blocks = [...document.querySelectorAll(".blocklyDraggable, .blocklyBlockCanvas .blocklyBlock")]
    .filter(vis).map((e) => (e.getAttribute("data") || "").trim()).filter(Boolean);
  const ws = window.Blockly && window.Blockly.getAllWorkspaces ? window.Blockly.getAllWorkspaces() : [];
  const main = ws.find((w) => w && w.id === "workspace") || ws[0];
  return {
    categories: [...new Set(cats)],
    blockTypes: [...new Set(blocks.map((b) => b.replace(/[0-9]+$/, "")))],
    flyoutHasText: [...document.querySelectorAll(".blocklyFlyout")].some((f) => vis(f) && (f.innerText || "").trim().length > 0),
    workspaceBlocks: main ? main.getAllBlocks(false).length : -1,
  };
});
console.log("BLOCKLY categories:", JSON.stringify(info.categories));
console.log("BLOCKLY blockTypes :", JSON.stringify(info.blockTypes));
console.log("BLOCKLY flyoutText :", info.flyoutHasText, " workspaceBlocks:", info.workspaceBlocks);
await page.screenshot({ path: join(OUT, "probe-blockly-mode2.png") });
console.log("failed responses (all):", [...new Set(failed)].join("\n  "));
await browser.close();
