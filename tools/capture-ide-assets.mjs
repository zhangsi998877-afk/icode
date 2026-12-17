// Mirrors every asset the real ICode IDE loads across all 6 learn_2026 tracks,
// and records every backend payload the account is allowed to see.
// Usage: node tools/capture-ide-assets.mjs [trackIndex ...]
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, installRetryRoute, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "ide-live");
const MIRROR = join(OUT, "mirror");
const STATE = join(OUT, "storage-state.json");

export const TRACKS = [
  { mode: 0, game: 26117701, alias: "图形化小低组" },
  { mode: 0, game: 26117702, alias: "图形化小高组" },
  { mode: 1, game: 26117711, alias: "Python小高组" },
  { mode: 1, game: 26117712, alias: "Python中学组" },
  { mode: 2, game: 26117721, alias: "C++小学组" },
  { mode: 2, game: 26117722, alias: "C++中学组" },
];

const manifestPath = join(OUT, "asset-manifest.json");
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {};
const apiPath = join(OUT, "api-calls.json");
const apiCalls = existsSync(apiPath) ? JSON.parse(readFileSync(apiPath, "utf8")) : [];
const pageLogPath = join(OUT, "page-log.json");
const pageLogs = existsSync(pageLogPath) ? JSON.parse(readFileSync(pageLogPath, "utf8")) : {};

const only = process.argv.slice(2).map(Number).filter((n) => Number.isInteger(n));
const tracks = only.length ? only.map((i) => TRACKS[i]) : TRACKS;

const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

function relFor(url) {
  const u = new URL(url);
  let p = decodeURIComponent(u.pathname);
  if (p === "/" || p === "") p = "/index.html";
  if (p.endsWith("/")) p += "index.html";
  return "ide" + p;
}

async function save(url, buf, contentType) {
  const rel = relFor(url);
  const dest = join(MIRROR, rel);
  mkdirSync(dirname(dest), { recursive: true });
  const prev = existsSync(dest) ? readFileSync(dest) : null;
  if (prev && Buffer.compare(prev, buf) === 0) return false;
  writeFileSync(dest, buf);
  manifest[url] = {
    rel,
    bytes: buf.length,
    sha256: createHash("sha256").update(buf).digest("hex"),
    contentType: contentType || "",
    fetchedAt: new Date().toISOString(),
  };
  return true;
}

const browser = await launchIdeBrowser({ headless: false });
const ctx = await browser.newContext({
  ignoreHTTPSErrors: true,
  viewport: null,
  storageState: existsSync(STATE) ? STATE : undefined,
});
await installRetryRoute(ctx, { onRetry: (i, u, m) => log("  retry", i, u.slice(0, 70), m) });
const page = await newIdePage(ctx);

let saved = 0;
let reused = 0;
page.on("response", async (resp) => {
  const url = resp.url();
  try {
    if (url.includes("service.icode.org.cn")) {
      const text = await resp.text().catch(() => "");
      apiCalls.push({ url: url.replace("https://service.icode.org.cn", ""), status: resp.status(), body: text });
      log("  [api]", resp.status(), url.replace("https://service.icode.org.cn", "").slice(0, 100), "len=" + text.length);
      return;
    }
    if (!url.startsWith("https://ide.icode.org.cn")) return;
    const buf = await resp.body();
    if (!buf || !buf.length) return;
    const ct = resp.headers()["content-type"] || "";
    const isHtml = /text\/html/i.test(ct) || /\.html(\?|$)/i.test(url);
    const target = isHtml ? "ide/index.html" : relFor(url);
    const dest = join(MIRROR, target);
    mkdirSync(dirname(dest), { recursive: true });
    const prev = existsSync(dest) ? readFileSync(dest) : null;
    if (prev && Buffer.compare(prev, buf) === 0) { reused++; return; }
    writeFileSync(dest, buf);
    manifest[url] = {
      rel: target,
      bytes: buf.length,
      sha256: createHash("sha256").update(buf).digest("hex"),
      contentType: ct,
      fetchedAt: new Date().toISOString(),
    };
    saved++;
  } catch (e) { log("  save-fail", url.slice(0, 80), e.message); }
});
page.on("pageerror", (e) => log("[pageerror]", String(e).slice(0, 140)));

const summary = [];
for (const track of tracks) {
  const url = `https://ide.icode.org.cn?highLevel=1&mode=${track.mode}&game=${track.game}&channel=learn_2026`;
  log("== track", track.alias, "mode=" + track.mode, "game=" + track.game);
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 180000 });
    const rendered = await waitForLevelRendered(page, 75000);
    await page.waitForTimeout(rendered ? 7000 : 3000);
    const info = await page.evaluate(() => ({
      url: location.href.slice(0, 100),
      text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 300),
      canvas: !!document.querySelector("canvas"),
      devtool: (window.__logbuf || []).some((l) => /DEVTOOL/i.test(l)),
    })).catch((e) => ({ err: e.message.slice(0, 80) }));
    log("  rendered=" + rendered, JSON.stringify(info).slice(0, 340));
    if (info.devtool) log("  !! devtool guard tripped");
    const shot = join(OUT, `track-${track.game}.png`);
    await page.screenshot({ path: shot }).catch(() => {});
    pageLogs[track.game] = await page.evaluate(() => (window.__logbuf || []).slice(0, 400)).catch(() => []);
    summary.push({ ...track, rendered, info, shot });
    await ctx.storageState({ path: STATE });
  } catch (e) {
    log("  TRACK FAILED", e.message.slice(0, 140));
    summary.push({ ...track, error: e.message.slice(0, 140) });
  }
}

writeFileSync(manifestPath, JSON.stringify(manifest, null, 1));
writeFileSync(apiPath, JSON.stringify(apiCalls, null, 1));
writeFileSync(pageLogPath, JSON.stringify(pageLogs, null, 1));
writeFileSync(join(OUT, "capture-summary.json"), JSON.stringify(summary, null, 1));
const bytes = Object.values(manifest).reduce((a, b) => a + b.bytes, 0);
log(`DONE new=${saved} reused=${reused} assets=${Object.keys(manifest).length} bytes=${bytes} api=${apiCalls.length}`);
await browser.close();
