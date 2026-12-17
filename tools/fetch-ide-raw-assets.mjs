// Pulls the Cocos raw assets the IDE needs (bg / musics / ui / sp / effects / particles)
// straight from the live IDE origin through a real Chrome session, and writes them
// into ide-live/mirror/ide/<same relative path>, updating ide-live/asset-manifest.json.
//
// The path -> uuid -> url map is derived from static/game/src/settings.js by
// tools/build-asset-url-map.mjs (Cocos 2.0 stores either an index into
// settings.uuids or a 22-char compressed uuid as the rawAssets.assets key).
//
// Usage: node tools/fetch-ide-raw-assets.mjs [prefix ...]
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "ide-live");
const MIRROR = join(OUT, "mirror");
const RES_ROOT = join(MIRROR, "ide", "static", "game", "res");
const STATE = join(OUT, "storage-state.json");
const manifestPath = join(OUT, "asset-manifest.json");
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};

const DEFAULT_PREFIXES = ["bg/", "musics/", "ui/", "sp/", "effects/", "particles/"];
const prefixes = process.argv.slice(2).filter((a) => !a.startsWith("-"));
const usePrefixes = prefixes.length ? prefixes : DEFAULT_PREFIXES;

const map = JSON.parse(readFileSync(join(OUT, "asset-url-map.json"), "utf8"));
const wantedRows = map.filter((r) => usePrefixes.some((p) => r.path.startsWith(p)));
// each row expands to the concrete files the engine actually requests
const wanted = wantedRows.flatMap((r) =>
  r.targets.map((t) => ({ ...t, path: r.path, type: r.type, imported: r.imported })),
);
const todo = wanted.filter((t) => !existsSync(join(RES_ROOT, t.rel.replace(/\//g, "\\"))));

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
log(`entries=${wantedRows.length} files=${wanted.length} missing=${todo.length} prefixes=${usePrefixes.join(",")}`);

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: null,
  storageState: existsSync(STATE) ? STATE : undefined,
});
const page = await ctx.newPage();
await page.addInitScript(CONSOLE_BUFFER_INIT);
await page.goto("https://ide.icode.org.cn/?highLevel=1&mode=1&game=26117712&channel=learn_2026", {
  waitUntil: "domcontentloaded",
  timeout: 90000,
});
log("same-origin ready:", await page.evaluate(() => location.origin));

let saved = 0;
const missing = [];
const failed = [];
const BATCH = 8;
for (let i = 0; i < todo.length; i += BATCH) {
  const slice = todo.slice(i, i + BATCH);
  const urls = slice.map((r) => r.url);
  let out;
  try {
    out = await page.evaluate(async (list) => {
      const res = [];
      for (const u of list) {
        try {
          const r = await fetch(u, { credentials: "include" });
          if (!r.ok) { res.push({ u, status: r.status }); continue; }
          const b = new Uint8Array(await r.arrayBuffer());
          let s = "";
          for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
          res.push({ u, status: r.status, b64: btoa(s) });
        } catch (e) {
          res.push({ u, status: 0, err: String(e.message).slice(0, 80) });
        }
      }
      return res;
    }, urls);
  } catch (e) {
    log("batch error at", i, e.message.slice(0, 100));
    await page.waitForTimeout(1500);
    i -= BATCH;
    continue;
  }
  for (const r of out) {
    const row = slice.find((s) => s.url === r.u);
    if (r.b64) {
      const buf = Buffer.from(r.b64, "base64");
      const dest = join(RES_ROOT, row.rel.replace(/\//g, "\\"));
      mkdirSync(dirname(dest), { recursive: true });
      writeFileSync(dest, buf);
      manifest["https://ide.icode.org.cn" + row.url] = {
        rel: "ide/static/game/res/" + row.rel,
        bytes: buf.length,
        sha256: "",
        contentType: "",
        fetchedAt: new Date().toISOString(),
      };
      saved++;
      log(`  ${r.status} ${buf.length.toString().padStart(8)} ${row.path}`);
    } else {
      failed.push({ path: row.path, url: row.url, status: r.status, err: r.err });
      log(`  !! ${r.status || "ERR"} ${row.path} ${r.err || ""}`);
    }
  }
  if ((i / BATCH) % 10 === 0) log(`  progress ${i + slice.length}/${todo.length} saved=${saved} failed=${failed.length}`);
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
log(`DONE saved=${saved} failed=${failed.length}`);
if (failed.length) writeFileSync(join(OUT, "raw-asset-failures.json"), JSON.stringify(failed, null, 1));
await browser.close();


