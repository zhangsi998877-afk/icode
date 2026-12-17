// Mirrors every discoverable GameConfig/<gameId>.json from the live IDE origin into
// ide-live/gameconfig/, so the local replica can serve every practice track the
// platform has ever published, not just the six learn_2026 ones.
//
// Usage: node tools/fetch-gameconfigs.mjs
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "ide-live", "gameconfig");
mkdirSync(OUT, { recursive: true });

const ch = JSON.parse(readFileSync(join(ROOT, "app", "data", "live", "channels.json"), "utf8"));
const channels = Array.isArray(ch) ? ch : Object.values(ch);
const ids = new Set();
for (const c of channels) for (const g of (c.eventGames || [])) ids.add(String(g.gameId));
const list = [...ids].sort();
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
log(`discovering GameConfig for ${list.length} gameIds`);

const b = await launchIdeBrowser({ headless: false });
const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: null });
const page = await newIdePage(ctx);
await page.goto("https://ide.icode.org.cn/?highLevel=1&mode=1&game=26117712&channel=learn_2026", { waitUntil: "domcontentloaded", timeout: 120000 });
for (let i = 0; i < 20 && page.url() === "about:blank"; i++) await page.waitForTimeout(500);

const found = [];
let saved = 0;
for (const id of list) {
  const dest = join(OUT, `${id}.json`);
  let bytes = "";
  try {
    bytes = await page.evaluate(async (gid) => {
      const r = await fetch("/GameConfig/" + gid + ".json", { credentials: "include" });
      return r.ok ? await r.text() : "";
    }, id);
  } catch (e) { log("  err", id, String(e.message).slice(0, 60)); }
  if (!bytes) { log("  404", id); continue; }
  if (!existsSync(dest)) { writeFileSync(dest, bytes); saved++; }
  found.push({ id, bytes: bytes.length });
  log(`  ${id} ${bytes.length}B`);
}
writeFileSync(join(ROOT, "evidence", "68-gameconfigs", "index.json"), JSON.stringify({ found, total: found.length }, null, 1));
log(`DONE saved=${saved} total=${found.length}`);
await b.close();
process.exit(0);
