// Re-fetch every GameConfig from the live production IDE and compare the bytes
// with the local copy. The level data is what makes a level the same level, so
// a stale or synthesised config would silently change every map.
import { launchIdeBrowser, newIdePage } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto";

const OUT = "ide-live/gameconfig";
const files = fs.readdirSync(OUT).filter(f => f.endsWith(".json"));
const b = await launchIdeBrowser({ headless: true });
const ctx = await b.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1400, height: 900 } });
const page = await newIdePage(ctx);
page.setDefaultTimeout(120000);
await page.goto("https://ide.icode.org.cn/?highLevel=1&mode=1&game=26117712&channel=learn_2026", { waitUntil: "domcontentloaded", timeout: 120000 });
await page.waitForTimeout(4000);
const rows = [];
for (const f of files) {
  const id = f.replace(".json", "");
  let prod = "";
  try {
    prod = await page.evaluate(async (gid) => {
      const r = await fetch("/GameConfig/" + gid + ".json", { credentials: "include" });
      return r.ok ? await r.text() : "";
    }, id);
  } catch (e) { /* reported below */ }
  const localBytes = fs.readFileSync(path.join(OUT, f));
  const localHash = crypto.createHash("sha256").update(localBytes).digest("hex");
  const prodHash = prod ? crypto.createHash("sha256").update(Buffer.from(prod, "utf8")).digest("hex") : null;
  rows.push({ id, localBytes: localBytes.length, prodBytes: prod ? Buffer.byteLength(prod, "utf8") : 0, localHash, prodHash, same: prodHash === localHash, prodEmpty: !prod });
}
fs.mkdirSync("evidence/118-gameconfig-parity", { recursive: true });
fs.writeFileSync("evidence/118-gameconfig-parity/gameconfig-parity.json", JSON.stringify({ generatedAt: new Date().toISOString(), total: rows.length, same: rows.filter(r=>r.same).length, diff: rows.filter(r=>!r.same && !r.prodEmpty).length, empty: rows.filter(r=>r.prodEmpty).length, rows }, null, 1));
console.log("total", rows.length, "same", rows.filter(r=>r.same).length, "diff", rows.filter(r=>!r.same && !r.prodEmpty).length, "empty(prod 404)", rows.filter(r=>r.prodEmpty).length);
for (const r of rows) if (!r.same) console.log("  ", r.id, r.localBytes, "->", r.prodBytes, r.prodEmpty ? "(prod empty)" : "(BYTES DIFFER)");
await b.close();

