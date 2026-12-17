// Mirrors every map/ asset of the exercise IDE into ide-live/mirror/ide/static/game/res.
//
// Facts established by probing the live origin (ide.icode.org.cn):
//   * The origin deploys ONLY the Cocos import form
//     `res/import/<xx>/<full-uuid>.json`. The raw `res/raw-assets/.../<uuid>.tmx`
//     path answers 404 - the Tiled XML is embedded in the import JSON as
//     `tmxXmlStr`. Mirroring the raw .tmx is therefore useless.
//   * Import files are named with the full uuid; the only exceptions are three
//     shared atlas bundles that use a 9-char short stem, none of which are maps.
//   * Tile images still need both forms: `raw-assets/<xx>/<uuid>.png` for the
//     texture plus `import/<xx>/<uuid>.json` for the cc.Texture2D metadata.
//
// Usage: node tools/fetch-map-assets.mjs [--limit N] [--concurrency N] [--prefix map/]
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "ide-live");
const RES_ROOT = join(OUT, "mirror", "ide", "static", "game", "res");
const STATE = join(OUT, "storage-state.json");
const manifestPath = join(OUT, "asset-manifest.json");
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};

const argv = process.argv.slice(2);
const argOf = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? Number(argv[i + 1]) : d; };
const argStr = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const LIMIT = argOf("--limit", 0);
const CONC = argOf("--concurrency", 24);
const PREFIX = argStr("--prefix", "map/");
const RETRIES = argOf("--retries", 3);

const map = JSON.parse(readFileSync(join(OUT, "asset-url-map.json"), "utf8"));
const rows = map.filter((r) => r.path.startsWith(PREFIX) && r.uuid);

// url -> res-relative path.
// Every row contributes its declared raw target(s); texture-like assets also need
// the Cocos import JSON that carries the cc.Texture2D / cc.SpriteAtlas metadata,
// and Tiled maps only exist upstream as the import JSON (tmxXmlStr embedded).
const targets = new Map();
for (const r of rows) {
  const u = r.uuid;
  const xx = u.slice(0, 2);
  const ext = (r.ext || "").slice(1).toLowerCase();
  for (const t of r.targets || []) if (t.url) targets.set(t.url, t.rel);
  if (["tmx", "tsx", "plist", "png", "jpg"].includes(ext)) {
    targets.set(`/static/game/res/import/${xx}/${u}.json`, `import/${xx}/${u}.json`);
  }
}
let todo = [...targets.entries()].filter(([, rel]) => !existsSync(join(RES_ROOT, rel.split("/").join("\\"))));
if (LIMIT) todo = todo.slice(0, LIMIT);

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
log(`prefix=${PREFIX} rows=${rows.length} urls=${targets.size} missing=${todo.length} concurrency=${CONC}`);

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: null,
  storageState: existsSync(STATE) ? STATE : undefined,
});
const page = await newIdePage(ctx);
await page.goto("https://ide.icode.org.cn/?highLevel=1&mode=1&game=26117712&channel=learn_2026", {
  waitUntil: "domcontentloaded",
  timeout: 120000,
});
for (let i = 0; i < 20 && page.url() === "about:blank"; i++) await page.waitForTimeout(500);
log("same-origin ready:", page.url());

const fetchBatch = (urls) =>
  page.evaluate(async (list) => {
    const one = async (u) => {
      for (let t = 0; t < 3; t++) {
        try {
          const r = await fetch(u, { credentials: "include" });
          if (!r.ok) return { u, status: r.status };
          const b = new Uint8Array(await r.arrayBuffer());
          let s = "";
          for (let k = 0; k < b.length; k += 32768) s += String.fromCharCode.apply(null, b.subarray(k, k + 32768));
          return { u, status: r.status, b64: btoa(s) };
        } catch (e) {
          if (t === 2) return { u, status: 0, err: String(e && e.message).slice(0, 90) };
          await new Promise((r) => setTimeout(r, 400 * (t + 1)));
        }
      }
    };
    return Promise.all(list.map(one));
  }, urls);

let saved = 0, failed = 0, bytes = 0;
const fails = [];
const t0 = Date.now();
for (let i = 0; i < todo.length; i += CONC) {
  const slice = todo.slice(i, i + CONC);
  let out = null;
  for (let a = 0; a < RETRIES && !out; a++) {
    try {
      out = await fetchBatch(slice.map(([u]) => u));
    } catch (e) {
      log("batch error at", i, String(e.message).slice(0, 90));
      await page.waitForTimeout(1500);
      if (page.url() === "about:blank") await page.waitForTimeout(1000);
    }
  }
  if (!out) { failed += slice.length; for (const [u] of slice) fails.push({ url: u, status: -1, err: "batch failed" }); continue; }
  for (const r of out) {
    const rel = targets.get(r.u);
    if (r.b64) {
      const buf = Buffer.from(r.b64, "base64");
      const dest = join(RES_ROOT, rel.split("/").join("\\"));
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, buf);
      manifest["https://ide.icode.org.cn" + r.u] = {
        rel: "ide/static/game/res/" + rel,
        bytes: buf.length,
        sha256: "",
        contentType: "",
        fetchedAt: new Date().toISOString(),
      };
      saved++; bytes += buf.length;
    } else {
      failed++; fails.push({ url: r.u, status: r.status, err: r.err });
      if (fails.length <= 20) log(`  !! ${r.status || "ERR"} ${r.u} ${r.err || ""}`);
    }
  }
  const done = i + slice.length;
  if ((i / CONC) % 20 === 0 || done === todo.length) {
    const rate = done / Math.max((Date.now() - t0) / 1000, 0.1);
    log(`  ${done}/${todo.length} saved=${saved} failed=${failed} ${(bytes / 1048576).toFixed(1)}MB ${rate.toFixed(1)}/s eta=${Math.round((todo.length - done) / Math.max(rate, 0.01))}s`);
    writeFileSync(manifestPath, JSON.stringify(manifest));
  }
}
writeFileSync(manifestPath, JSON.stringify(manifest));
if (fails.length) writeFileSync(join(OUT, "map-asset-failures.json"), JSON.stringify(fails, null, 1));
log(`DONE saved=${saved} failed=${failed} bytes=${(bytes / 1048576).toFixed(1)}MB elapsed=${Math.round((Date.now() - t0) / 1000)}s`);
await browser.close();
process.exit(0);
