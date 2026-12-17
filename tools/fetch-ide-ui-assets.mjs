// Mirrors the IDE's *UI* assets (map artwork, knowledge/command panels, welcome
// dialogs) from the production IDE into the local mirror.
//
// These are NOT part of the Cocos resource tree (static/game/res) that the
// original capture walked: they are referenced by the Vue bundle as
//   /images/<webpack-emitted>.png
//   /static/images/knowledge/<lang>/<file>
//   /static/images/commands/<lang>/<file>
//   /static/images/story/<lang>/<file>
//   /static/images/welcome/<lang>/<file>
// and were therefore never mirrored, which is why 关卡地图 bubbles rendered as
// plain ellipses and 操作说明 / 知识回顾 / 背景故事 opened empty panels.
//
// Usage: node tools/fetch-ide-ui-assets.mjs [--dry]
import { mkdirSync, writeFileSync, existsSync, statSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createHash } from "node:crypto";
import https from "node:https";

// ide.icode.org.cn is mapped to 127.0.0.1 in the local hosts file (that is how
// the browser reaches the mirror), so a plain fetch never leaves the machine.
// The production IDE is served from IDE_IP; talk to it directly with the right
// SNI + Host header.
const IDE_IP = "111.48.71.70";
const HOST = "ide.icode.org.cn";
function httpsGet(rel) {
  return new Promise((resolve) => {
    const req = https.request({ host: IDE_IP, servername: HOST, port: 443, path: "/" + rel, method: "GET",
      rejectUnauthorized: false, headers: { Host: HOST, "accept": "*/*" } }, (r) => {
      const chunks = []; r.on("data", (c) => chunks.push(c));
      r.on("end", () => resolve({ status: r.statusCode, body: Buffer.concat(chunks) }));
    });
    req.on("error", (e) => resolve({ status: 0, error: e.message }));
    req.setTimeout(30000, () => { req.destroy(); resolve({ status: 0, error: "timeout" }); });
    req.end();
  });
}

const ORIGIN = "https://ide.icode.org.cn";
const ROOT = resolve("ide-live/mirror/ide");
const GC_DIR = "ide-live/gameconfig";
const DRY = process.argv.includes("--dry");
const LANGS = ["zh", "en", "ar", "vi", "he"];

const cands = new Set();
const add = (rel) => cands.add(rel);

// ---- 1. webpack-emitted images (o.p + "images/xxx.png?hash")
const BUNDLES = ["ide-live/mirror/ide/build.c59ff474.js", "ide-live/mirror/ide/vendor.f5e69098.js"];
for (const f of BUNDLES) {
  if (!existsSync(f)) continue;
  const s = readFileSync(f, "utf8");
  for (const m of s.matchAll(/o\.p\+"([^"]+\.(?:png|jpg|jpeg|gif|webp|svg))(\?[^"]*)?"/g)) add(m[1]);
}
// ---- 2. data-driven panels, per language
const names = { knowledge: new Set(), command: new Set(), story: new Set(), interface: new Set() };
for (const f of readdirSync(GC_DIR)) {
  const g = JSON.parse(readFileSync(join(GC_DIR, f), "utf8"));
  for (const v of Object.values(g["Mars_functions_intro"] || {})) if (v?.image) names.knowledge.add(v.image);
  for (const v of Object.values(g["Mars_command_intro"] || {})) if (v?.image) names.command.add(v.image);
  for (const v of Object.values(g["Mars_story_intro"] || {})) if (v?.image) names.story.add(v.image);
  for (const v of Object.values(g["Mars_interface_intro"] || {})) if (v?.image) names.interface.add(v.image);
}
for (const lang of LANGS) {
  for (const n of names.knowledge) add(`static/images/knowledge/${lang}/${n}`);
  for (const n of names.command) add(`static/images/commands/${lang}/${n}`);
  for (const n of names.story) add(`static/images/story/${lang}/${n}`);
  for (const n of names.interface) { add(`static/images/${n}`); add(`static/images/welcome/${lang}/${n}`); }
  add(`static/images/welcome/${lang}/errMsg.png`);
  add(`static/images/welcome/${lang}/welcome.png`);
}
// ---- 3. runtime-constructed /static/images paths (IMG_BASE_URL + "x.png")
for (const p of [
  "static/images/checked.png", "static/images/block.png", "static/images/block2.png",
  "static/images/questionMark.png", "static/images/shadow_reload.png", "static/images/delVideo.png",
  "static/images/exitBrowser.png", "static/images/videobg.png",
  "static/images/videoplay/ICODE_VIDEO_CLOSE.png", "static/images/videoplay/icode-video-lock-time.png",
  "static/images/videoplay/icode-video-lock.png", "static/images/videoplay/icode-video-play.png",
]) add(p);
for (const lang of LANGS) {
  add(`static/video/${lang}/video01.mp4`);
  add(`static/images/audio/${lang}/sign03.png`);
  add(`static/images/skip/${lang}/errorChina_02.png`);
  add(`static/images/skip/${lang}/errorChina_01.png`);
}
// comment images: Mars_comment_images[levelId][lang] -> ./static/images/comment/<lang>/<file>
const commentNames = new Set();
for (const f of readdirSync(GC_DIR)) {
  const g = JSON.parse(readFileSync(join(GC_DIR, f), "utf8"));
  for (const v of Object.values(g["Mars_comment_images"] || {})) {
    if (!v || typeof v !== "object") continue;
    for (const [lang, file] of Object.entries(v)) if (file && typeof file === "string" && /\.png$/i.test(file)) commentNames.add(lang + "/" + file);
  }
}
for (const c of commentNames) add("static/images/comment/" + c);

// ---- 3. misc UI files referenced by literal paths
for (const p of [
  "static/images/sessionOut01.png", "static/images/game_bg01.png",
  "static/images/hour/icode_onhour_continue_btn.png", "static/images/hour/icode_onhour_exit.png",
  "static/images/hour/icode_onhour_get_price.png", "static/images/hour/icode_onhour_not_all_pass_btn.png",
  "static/images/hour/icode_onhour_exit_confirm.png", "static/images/hour/icode_onhour_not_complete.png",
  "static/images/hour/icode_onhour_not_all_pass.png",
]) add(p);

const list = [...cands].sort();
console.log("candidates:", list.length);

const results = [];
let ok = 0, skipped = 0, missing = 0;
const CONC = 8;
async function grab(rel) {
  const dest = join(ROOT, rel);
  if (existsSync(dest) && statSync(dest).size > 0) { skipped++; results.push({ rel, status: "cached", bytes: statSync(dest).size }); return; }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const r = await httpsGet(rel);
      if (r.status !== 200) { if (attempt === 3) { missing++; results.push({ rel, status: r.status, error: r.error }); } else await new Promise((s) => setTimeout(s, 600)); continue; }
      const buf = r.body;
      if (!buf.length) { missing++; results.push({ rel, status: "empty" }); return; }
      if (!DRY) { mkdirSync(dirname(dest), { recursive: true }); writeFileSync(dest, buf); }
      ok++;
      results.push({ rel, status: 200, bytes: buf.length, sha256: createHash("sha256").update(buf).digest("hex") });
      return;
    } catch (e) {
      if (attempt === 3) { missing++; results.push({ rel, status: "ERR", error: String(e.message).slice(0, 80) }); }
      else await new Promise((s) => setTimeout(s, 800));
    }
  }
}
for (let i = 0; i < list.length; i += CONC) await Promise.all(list.slice(i, i + CONC).map(grab));
console.log(`fetched=${ok} cached=${skipped} missing=${missing} dry=${DRY}`);
const byStatus = {};
for (const r of results) byStatus[r.status] = (byStatus[r.status] || 0) + 1;
console.log("by status:", JSON.stringify(byStatus));
writeFileSync("ide-live/ui-assets.json", JSON.stringify({ fetchedAt: new Date().toISOString(), origin: ORIGIN, counts: { ok, skipped, missing }, results }, null, 1));
const bad = results.filter((r) => r.status !== 200 && r.status !== "cached");
if (bad.length) console.log("non-200:\n" + bad.map((b) => "  " + b.status + "  " + b.rel).join("\n"));
