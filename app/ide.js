// Local mirror of the real ICode exercise IDE (ide.icode.org.cn).
//
// The IDE itself is a Cocos Creator 2.0.7 app whose level bodies live in
// GameConfig/<gameId>.json — 120 levels per learn_2026 track, mirrored verbatim
// into ide-live/. This module serves those bytes unchanged and implements the
// small backend the IDE talks to, using the exact response shapes observed on
// the production service for this account.
//
// Two details make the mirror work without touching a single application byte:
//   * the IDE derives its API base by swapping the leading subdomain of
//     window.location.origin ("ide" -> "service"). Served from the replica
//     origin (http://127.0.0.1:8080) that resolves back to the replica itself,
//     so no host rewriting is needed.
//   * level data is fetched with cc.loader.load("GameConfig/<gameId>.json"),
//     i.e. relative to the page, so hosting the IDE at /ide/ is enough.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const REPO = path.resolve(__dirname, "..");
const IDE_ROOT = path.join(REPO, "ide-live", "mirror", "ide");
const GAMECONFIG_DIR = path.join(REPO, "ide-live", "gameconfig");
const IDE_STATE_PATH = path.join(REPO, "app", "data", "ide-progress.json");

// The IDE bundle (build.c59ff474.js) encrypts the game/updateGameInfo submission with
// CryptoJS.AES.encrypt(encodeURIComponent(JSON.stringify(payload)),
//                      CryptoJS.enc.Utf8.parse(KEY), {mode:ECB, padding:Pkcs7}).toString()
// The key is the raw UTF-8 bytes of the 32-char literal (32 bytes => AES-256, not hex-decoded),
// and .toString() is plain base64 of the ciphertext (WordArray key => no OpenSSL "Salted__" prefix).
const SUBMIT_AES_KEY = "9a12100b0457ca48db65c9257a760b9c";
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));
// Same deployment override as app/start.js, so the IDE origin always follows the portal
// even when ICODE_PORT / ICODE_IDE_PORT / ICODE_HOST are set (see app/start.js).
require("./deploy-config").applyToConfig(CONFIG, process.env);
const store = require("./store");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".svg": "image/svg+xml", ".webp": "image/webp",
  ".ico": "image/x-icon", ".mp3": "audio/mpeg", ".mp4": "video/mp4",
  ".ogg": "audio/ogg", ".wav": "audio/wav", ".ttf": "font/ttf",
  ".woff": "font/woff", ".woff2": "font/woff2", ".eot": "application/vnd.ms-fontobject",
  ".map": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".atlas": "text/plain; charset=utf-8", ".plist": "text/plain; charset=utf-8",
  ".skel": "application/octet-stream", ".bin": "application/octet-stream",
};

// ------------------------------------------------------------------ state

function loadState() {
  const loaded = store.readJsonSafe(IDE_STATE_PATH, null);
  if (loaded.data) {
    if (loaded.recoveredFrom) console.log("[ide-local] progress recovered from " + path.basename(loaded.recoveredFrom));
    return loaded.data;
  }
  return { runs: {} };
}
let STATE = loadState();
if (!STATE.runs) STATE.runs = {};
function saveState() {
  try {
    store.writeJsonAtomic(IDE_STATE_PATH, JSON.stringify(STATE, null, 1));
  } catch (err) {
    console.error("[ide-local] progress save failed:", err && err.message);
  }
}

// Reset by deleting app/data/ide-progress.json (same as app/data/runtime.json).
function runState(gameId, userKey) {
  const key = String(gameId) + "::" + String(userKey || "local");
  if (!STATE.runs[key]) {
    STATE.runs[key] = { gameId: Number(gameId), levelId: 1, star: 0, score: 0, isClear: 0, isPassAllLevel: 0, history: {} };
  }
  return STATE.runs[key];
}

// ------------------------------------------------------------------ drafts
// Per-account, per-track, per-mode, per-level editor drafts.
//
// The production bundle keeps a working copy in ONE browser-local slot
// (localStorage["userAutoSaveCode"], written by autoSaveCode() on every RUN and
// restored by toFront_importCode on entry). That single slot is overwritten by
// whichever level ran last and is shared by every account on the browser, so it
// cannot satisfy "my code is still here when I come back to MY account". These
// drafts mirror that autosave to the host, keyed by account+track+mode+level, so
// re-entry from any machine on the LAN restores the student's own code.
const DRAFTS_PATH = path.join(__dirname, "data", "ide-drafts.json");
function loadDrafts() {
  const loaded = store.readJsonSafe(DRAFTS_PATH, null);
  if (loaded.data) {
    if (loaded.recoveredFrom) console.log("[ide-local] drafts recovered from " + path.basename(loaded.recoveredFrom));
    return loaded.data.drafts && typeof loaded.data.drafts === "object" ? loaded.data.drafts : {};
  }
  return {};
}
let DRAFTS = loadDrafts();
function saveDrafts() {
  try { store.writeJsonAtomic(DRAFTS_PATH, JSON.stringify({ drafts: DRAFTS })); }
  catch (err) { console.warn("[ide-local] draft save failed:", err && err.message); }
}
function draftKey(gameId, mode, levelId, userKey) {
  return [Number(gameId) || 0, String(mode == null ? "" : mode), Number(levelId) || 1, String(userKey || "local")].join("::");
}

function gameConfig(gameId) {
  const file = path.join(GAMECONFIG_DIR, `${gameId}.json`);
  if (!fs.existsSync(file)) return null;
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}

// How many levels a track REALLY has.
//
// Mars_MarsSheetData holds one level *definition* per number, but the IDE only
// offers the levels that have a stage behind them (Mars_StageData). For every
// published track the two agree - except 26116611, whose sheet defines 60
// levels while only 30 have a stage. Counting the sheet there offered 30
// levels that can never load: the student picks one and the game area stays
// empty. The playable count is the stage list, capped by the sheet.
function maxLevelOf(gameId) {
  const cfg = gameConfig(gameId);
  if (!cfg) return 120;
  const sheet = cfg.Mars_MarsSheetData || {};
  const sheetIds = Object.keys(sheet).map(Number).filter(Number.isFinite);
  const sheetMax = sheetIds.length ? Math.max(...sheetIds) : 0;
  const stages = cfg.Mars_StageData || {};
  let stageMax = 0;
  for (const s of Object.values(stages)) {
    for (const raw of String(s.levelIds == null ? "" : s.levelIds).split(",")) {
      const n = parseInt(raw, 10);
      if (Number.isFinite(n) && n > stageMax) stageMax = n;
    }
  }
  if (stageMax > 0) return Math.min(sheetMax || stageMax, stageMax);
  return sheetMax || 120;
}

// ------------------------------------------------------------------ crypto

function decryptSubmit(body) {
  try {
    let raw = String(body || "").trim();
    if (!raw) return null;
    if (raw.startsWith('"')) raw = JSON.parse(raw);
    const decipher = crypto.createDecipheriv("aes-256-ecb", Buffer.from(SUBMIT_AES_KEY, "utf8"), null);
    decipher.setAutoPadding(true);
    let plain = Buffer.concat([decipher.update(Buffer.from(raw, "base64")), decipher.final()]).toString("utf8");
    try { plain = decodeURIComponent(plain); } catch { /* already decoded */ }
    return JSON.parse(plain);
  } catch { return null; }
}

// ------------------------------------------------------------------ static

// The IDE serves thousands of game assets whose URLs are Cocos UUIDs.
//
// A UUID is a *name*, not a content hash: the very same URL can legitimately
// serve different bytes after the mirror is repaired in place (that is exactly
// what happened to the airship SpriteFrame metadata and the UI art). Serving
// those files as `immutable, max-age=604800` therefore pins a student's
// browser to a broken build for a week, and no amount of server-side fixing
// can reach them. Always revalidate instead: the strong ETag below turns the
// revalidation into a 304 with an empty body, so a repaired asset reaches
// every classroom browser on the next reload at LAN-cheap cost.
const MIRROR_CACHE_CONTROL = "no-cache";

function serveFile(res, filePath, req) {
  const ext = path.extname(filePath).toLowerCase();
  let body, st = null;
  try { body = fs.readFileSync(filePath); st = fs.statSync(filePath); }
  catch (err) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Not Found"); }
  const etag = st ? '"' + st.size + "-" + st.mtimeMs + '"' : '"' + body.length + '"';
  const cacheControl = MIRROR_CACHE_CONTROL;
  if (req && req.headers && req.headers["if-none-match"] === etag) {
    res.writeHead(304, { "ETag": etag, "Cache-Control": cacheControl });
    return res.end();
  }
  res.writeHead(200, {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Length": body.length,
    "Cache-Control": cacheControl,
    "ETag": etag,
  });
  res.end(body);
}

// Serves the mirrored IDE. `relPath` is the portion after /ide/.
function serveIdeStatic(req, res, relPath) {
  let rel = relPath.replace(/^\/+/, "");
  if (rel === "" || rel.endsWith("/")) rel += "index.html";
  const target = path.resolve(IDE_ROOT, rel);
  if (!target.startsWith(path.resolve(IDE_ROOT))) {
    res.writeHead(403); return res.end("Forbidden");
  }
  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    if (isIdeShell(rel)) return serveIdeShell(req, res, target);
    if (isIdeBundle(rel)) return serveIdeBundle(req, res, target);
    return serveFile(res, target, req);
  }
  // A request that names a file (has an extension) is an ASSET, not an in-app route.
  // Answering it with index.html/200 makes the browser silently fail to decode the
  // image and every such panel renders as an invisible transparent box, so a genuine
  // 404 is the honest answer. Extension-less paths are vue-router routes and still
  // fall back to the shell (the IDE boots from a directory URL).
  if (/\.[A-Za-z0-9]{2,5}$/.test(rel)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" });
    return res.end("asset not mirrored: " + rel);
  }
  // The IDE boots from a directory URL; unknown in-app routes fall back to the
  // shell so a deep link such as /ide/?mode=1 works.
  const shell = path.join(IDE_ROOT, "index.html");
  if (fs.existsSync(shell)) return serveFile(res, shell, req);
  res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("IDE mirror not found. Run: node tools/capture-ide-assets.mjs");
}

// The IDE's own index.html is augmented on the way out (never on disk) with the
// local portal origin plus the local UI theme; the Vue bundle is augmented with a
// getHomePage() that returns that portal. Both are response rewrites only.
const IDE_SHELL = "index.html";
const IDE_BUNDLE = "build.c59ff474.js";
function isIdeShell(rel) { return path.basename(rel) === IDE_SHELL; }
function isIdeBundle(rel) { return path.basename(rel) === IDE_BUNDLE; }

// Portal origin for the *requesting* host, so a LAN student on 192.168.x.x is sent back
// to 192.168.x.x:8080 and not to 127.0.0.1. Falls back to the configured port.
function portalOriginFor(req) {
  const cfg = CONFIG;
  const port = Number((cfg && cfg.port) || 8080);
  const host = String((req && req.headers && req.headers.host) || "").split(":")[0];
  const proto = String((req && req.headers && (req.headers["x-forwarded-proto"] || "http"))).split(",")[0].trim();
  const hostname = host || "127.0.0.1";
  return proto + "://" + hostname + ":" + port;
}

// Production getHomePage() rebuilds a *remote* contest host from window.location.origin
// (leading-subdomain swap). On the replica origin that collapses back to the IDE's own
// origin, so 退出 navigated to http://<host>:8081/<channel>/userIndex, which the IDE's
// history-mode router matches with "/:cid/:data" and renders as an empty view: a blank
// white page. Point it at the local practice portal instead.
const OLD_GET_HOME = '{key:"getHomePage",value:function(){var e=window.bridge.getCurrentChannel();return"gd"==e?"https://gd.icode.org.cn/userIndex":"icode"==e||"tourist"==e?A.a("ide","home"):e?A.a("ide","c")+"/"+e+"/userIndex":A.a("ide","home")}}';
const NEW_GET_HOME = '{key:"getHomePage",value:function(){var e=window.__ICODE_PORTAL__;if(e)return e+"/portal";var t=location.protocol+"//"+location.hostname+":"+(location.port==="8081"?"8080":location.port);return t+"/portal"}}';

// The IDE bundle resolves its UI language as
//   ?language=  ->  cookie  ->  sessionStorage  ->  localStorage
//   ->  (navigator.language === "zh-CN" ? "zh" : "")  ->  "en"
// A student on an en-US Windows therefore gets an English IDE out of a Chinese-only
// mirror. Pin every one of those channels to "zh" before the bundle parses, so the
// whole classroom sees the same interface regardless of browser locale.
const IDE_SHELL_HEAD =
  '<script>window.__ICODE_PORTAL__ = PORTAL_ORIGIN;</script>\n' +
  '<script>(function(){try{localStorage.setItem("language","zh");sessionStorage.setItem("language","zh");document.cookie="language=zh;path=/;max-age=31536000";}catch(e){}})();</script>\n' +
  // First-visit contest promo video. The upstream bundle shows a fullscreen
  // <div class="asc videoShow"> (z-index 98888888) for gameId 26116611 the very
  // first time a browser opens the IDE. It never ends on its own: the video sits
  // paused behind a click-to-play mask, so the class sees a black screen with a
  // frozen Dev and no spaceship, and the level underneath never finishes
  // loading its textures. The classroom mirror is offline-first, so the promo
  // clip is dropped here and a watchdog removes the mask if it ever appears.
  '<script>(function(){try{localStorage.setItem("firstVideoVisible","1");}catch(e){}})();</script>\n' +
  '<script>(function(){var n=0;function c(){try{var v=document.querySelector(".asc.videoShow");if(v){var p=v.querySelector("video");if(!p||p.paused||p.currentTime<=0.2){v.remove();try{if(window.bridge&&window.bridge.sendToGame)window.bridge.sendToGame({method:"stopRunAction"});}catch(e){}}}}catch(e){}if(n++<30)setTimeout(c,800);}if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",function(){setTimeout(c,3000);});else setTimeout(c,3000);})();</script>\n' +
  // Editor-draft sync lives in /local-drafts.js (served from app/public by the
  // IDE origin). It hands the bundle the per-level draft of the level that is
  // being opened, mirrors every autosave on RUN to the host and mirrors the
  // reset-code button. It must load before the bundle touches the slot, and
  // the head is the only place that runs early enough.
  // Account hand-off. The portal issues the IDE link with ?userId=<account>; the
  // IDE mirrors it into a host-scoped cookie so that every later XHR from the
  // IDE (this one, and the bundle's own game/* calls) files the student's
  // levels and drafts under THAT account even when the session cookie cannot
  // reach this host (student opened the IDE directly, or a shared classroom PC).
  '<script>(function(){try{var u=new URLSearchParams(location.search).get("userId");' +
  'if(u&&/^\d+$/.test(u)&&u!=="0")document.cookie="icode_local_uid="+encodeURIComponent(u)+";path=/;max-age=2592000";' +
  'if(!/(^|;)\s*icode_local_anon=/.test(document.cookie))document.cookie="icode_local_anon="+Math.random().toString(36).slice(2,10)+Date.now().toString(36)+";path=/;max-age=2592000";' +
  '}catch(e){}})();</script>\n' +
  '<script src="/local-drafts.js"></script>\n' +
  '<link rel="stylesheet" href="/static/local-ui.css?v=1">\n';

function serveIdeShell(req, res, filePath) {
  const origin = portalOriginFor(req);
  let html = fs.readFileSync(filePath, "utf8");
  const boot = IDE_SHELL_HEAD.replace("PORTAL_ORIGIN", JSON.stringify(origin));
  if (html.includes("</head>")) html = html.replace("</head>", boot + "</head>");
  else html = boot + html;
  res.writeHead(200, {
    "Content-Type": MIME[".html"],
    "Content-Length": Buffer.byteLength(html),
    "Cache-Control": "no-cache",
  });
  res.end(html);
}

const BUNDLE_CACHE = new Map();
function serveIdeBundle(req, res, filePath) {
  let buf = BUNDLE_CACHE.get(filePath);
  if (!buf) {
    const text = fs.readFileSync(filePath, "utf8");
    if (!text.includes(OLD_GET_HOME)) {
      console.warn("  [ide-local] getHomePage anchor not found in " + path.basename(filePath) + "; exit link left unchanged");
    }
    buf = Buffer.from(text.split(OLD_GET_HOME).join(NEW_GET_HOME), "utf8");
    BUNDLE_CACHE.set(filePath, buf);
    console.log("  [ide-local] " + path.basename(filePath) + ": exit/return links -> local practice portal");
  }
  res.writeHead(200, { "Content-Type": MIME[".js"], "Content-Length": buf.length, "Cache-Control": "no-cache" });
  res.end(buf);
}

function serveGameConfig(res, gameId) {
  const file = path.join(GAMECONFIG_DIR, `${gameId}.json`);
  if (!fs.existsSync(file)) {
    res.writeHead(404, { "Content-Type": MIME[".json"] });
    return res.end(JSON.stringify({ code: 17, msg: "GameConfig not found" }));
  }
  serveFile(res, file);
}

// --------------------------------------------------------- local practice control
//
// The real IDE only ever enters "the level the pointer says", so practising an
// arbitrary level locally means moving that pointer. These endpoints do exactly
// that (and nothing else): no level is ever marked cleared, no score is invented.
//
//   GET /_local/level?gameId=26117712&level=57[&userId=9000003]
//   GET /_local/progress[?gameId=...][&userId=...]
//   GET /_local/reset[?userId=...]
function handleLocalControl(req, res, route, params, ctx) {
  const action = String(route || "").replace(/^\/+/, "").replace(/^_local\//, "");
  const userKey = ownerKeyOf(req, ctx.db, params);
  if (action === "reset") {
    // Per-account reset only. Wiping every run would destroy every other student's progress.
    // If no userKey can be resolved, refuse rather than nuke the whole table.
    const uk = ownerKeyOf(req, ctx.db, params);
    if (!uk) return { code: 400, msg: "reset requires an authenticated account" };
    for (const k of Object.keys(STATE.runs)) {
      if (k.endsWith("::" + uk)) delete STATE.runs[k];
    }
    saveState();
    return { code: 0, data: { reset: true, userKey: uk } };
  }
  if (action === "progress") {
    const gameId = Number(params.gameId);
    const runs = {};
    for (const [k, v] of Object.entries(STATE.runs)) {
      if (!gameId || k.startsWith(gameId + "::")) runs[k] = v;
    }
    return { code: 0, data: { runs, maxLevel: gameId ? maxLevelOf(gameId) : null, userKey } };
  }
  if (action === "level") {
    const gameId = Number(params.gameId);
    const cfg = gameConfig(gameId);
    if (!cfg) return { code: 404, msg: "unknown gameId " + params.gameId };
    const maxLevel = maxLevelOf(gameId);
    const level = Math.min(Math.max(1, Number(params.level) || 1), maxLevel);
    const run = runState(gameId, userKey);
    run.levelId = level;
    run.stageId = String(level);
    run.gameId = gameId;
    saveState();
    return { code: 0, data: { gameId, levelId: level, stageId: String(level), maxLevel, userKey } };
  }
  // ---- per-account editor drafts (local-only surface; not in the production API) ----
  if (action === "codeDraft") {
    // GET: the draft for an explicit level, or for the account's current level in this track.
    const gameId = Number(params.gameId);
    const run = runState(gameId, userKey);
    const levelId = Number(params.levelId) || run.levelId || 1;
    const mode = params.mode == null ? "" : String(params.mode);
    const rec = DRAFTS[draftKey(gameId, mode, levelId, userKey)];
    return { code: 0, data: rec ? { gameId, levelId, mode, code: rec.code, updatedAt: rec.updatedAt, userKey } : { gameId, levelId, mode, code: null, userKey } };
  }
  if (action === "codeDraftSave") {
    const gameId = Number(params.gameId);
    const levelId = Number(params.levelId) || 1;
    const mode = params.mode == null ? "" : String(params.mode);
    const code = typeof params.code === "string" ? params.code : "";
    DRAFTS[draftKey(gameId, mode, levelId, userKey)] = { code, updatedAt: Date.now() };
    saveDrafts();
    return { code: 0, data: { saved: true, gameId, levelId, mode, userKey } };
  }
  if (action === "codeDraftClear") {
    const gameId = Number(params.gameId);
    const levelId = Number(params.levelId) || runState(gameId, userKey).levelId || 1;
    const mode = params.mode == null ? "" : String(params.mode);
    delete DRAFTS[draftKey(gameId, mode, levelId, userKey)];
    saveDrafts();
    return { code: 0, data: { cleared: true, gameId, levelId, mode, userKey } };
  }
  return { code: 404, msg: "unknown _local route: " + action };
}

// Per-account progress snapshot for the practice portal. The portal needs, for every
// mirrored track, how far a given account has advanced so the student home can show real
// numbers. runState() is keyed by "<gameId>::<userKey>", so this reads the same records the
// IDE writes on every cleared level.
function progressFor(userId) {
  const key = String(userId || "local");
  const out = {};
  for (const [k, v] of Object.entries(STATE.runs)) {
    const sep = k.lastIndexOf("::");
    const gameId = Number(k.slice(0, sep));
    const owner = k.slice(sep + 2);
    if (!Number.isFinite(gameId) || owner !== key) continue;
    out[gameId] = {
      levelId: v.levelId || 1,
      star: v.star || 0,
      score: v.score || 0,
      isClear: v.isClear || 0,
      isPassAllLevel: v.isPassAllLevel || 0,
      doneCount: Object.keys(v.history || {}).length,
      maxLevel: maxLevelOf(gameId),
    };
  }
  return out;
}

function flushState() {
  try { saveState(); saveDrafts(); } catch (err) { console.error("[ide-local] flush failed:", err && err.message); }
}

module.exports = {
  IDE_ROOT, GAMECONFIG_DIR, IDE_STATE_PATH,
  flushState,
  serveIdeStatic, serveGameConfig, gameConfig, maxLevelOf,
  handleIdeApi, handleLocalControl, progressFor,
  resetState: () => { STATE = { runs: {} }; saveState(); },
};

// ------------------------------------------------------------------ API
//
// Response shapes are taken verbatim from the production service responses
// captured for this account (evidence/49-ide-live/apis.json):
//   game/queryUserGameInfo    -> {code:0,data:{...},msg:"修改数据库信息!"}
//   game/finalCountdown       -> {code:0,data:<seconds>}
//   checkPointer/getCheckPointer -> {code:83|87,data:{...},msg:"查询成功"}
//   game/queryGameLevelSetting-> {code:0,msg:"获取关卡信息成功!"}
// `raw: true` responses are serialised verbatim (foo/getTime returns a bare number).

function ok(data, msg) { return msg === undefined ? { code: 0, data } : { code: 0, data, msg }; }

// ------------------------------------------------------------------ identity
//
// Every byte of student state (cleared levels, stars, editor drafts) is filed
// under ONE owner key, and the owner must be the *account*, never "whoever
// happened to be sitting at the browser". The key is resolved from, in order:
//
//   1. the portal session cookie      -> the signed-in account (authoritative)
//   2. the icode_local_uid cookie     -> the account the IDE link was issued
//                                          for (survives a host change between
//                                          the portal and the IDE port)
//   3. an explicit ?userId= parameter -> used by the portal's own jump API
//   4. the icode_local_anon cookie    -> a per-browser anonymous bucket, so a
//                                          shared classroom PC cannot leak one
//                                          student's code into another's
//   5. "local"                        -> last-resort legacy bucket
//
// Cookies ignore ports, so the session cookie set on :8080 is also sent to the
// IDE on :8081 as long as both use the same host. Steps 2/3 cover the cases
// where they do not (student opens the IDE directly, or the teacher hands out
// a LAN link while the portal was opened on 127.0.0.1).

function sessionUserId(req, db) {
  const jar = parseCookies(req);
  const sid = jar.icode_local_sid || jar.SESSION || jar.session;
  // Key progress by userId, not by session id: every login mints a fresh random
  // session (start.js userLogin), so a session-keyed store would reset the
  // student's cleared levels on each new sign-in. userId keeps it per-account.
  if (sid && db && db.sessions && db.sessions[sid] && db.sessions[sid].userId) {
    return String(db.sessions[sid].userId);
  }
  return null;
}

function cookieUserId(req) {
  const uid = parseCookies(req).icode_local_uid;
  const s = String(uid == null ? "" : uid).trim();
  return /^\d+$/.test(s) && s !== "0" ? s : null;
}

function anonKeyOf(req) {
  const a = parseCookies(req).icode_local_anon;
  const s = String(a == null ? "" : a).trim();
  return s ? "anon:" + s : null;
}

// The IDE passes the account identity through the same session cookie the SPA
// uses; fall back to a stable anonymous key so the IDE is still usable offline.
function userKeyOf(req, db) {
  return sessionUserId(req, db) || cookieUserId(req) || anonKeyOf(req) || "local";
}

// Owner key for the local-control endpoints. The session always wins over an
// explicit parameter, so a student cannot address another account's state by
// editing a query string.
function ownerKeyOf(req, db, params) {
  const s = sessionUserId(req, db);
  if (s) return s;
  const p = params && params.userId != null ? String(params.userId).trim() : "";
  if (/^\d+$/.test(p) && p !== "0") return p;
  return userKeyOf(req, db);
}

function handleIdeApi(req, res, route, params, body, ctx) {
  const db = ctx.db;
  const user = ctx.currentUser ? ctx.currentUser(req) : null;
  const userKey = userKeyOf(req, db);
  const name = user ? (user.lastName || user.userName || "") : "";
  const firstName = user ? (user.firstName || "") : "";
  const realGameId = () => {
    const g = Number(params.gameId);
    if (Number.isFinite(g) && g > 0) return g;
    if (user && user.gameId) return Number(user.gameId);
    return 26117712;
  };

  switch (route) {
    // The SPA's own getTime already lives in start.js; the IDE reuses it.
    case "game/queryUserGameInfo": {
      const gameId = realGameId();
      const maxLevel = maxLevelOf(gameId);
      const run = runState(gameId, userKey);
      // A fresh run starts at level 1; resuming continues from the saved level.
      if (!run.levelId) run.levelId = 1;
      if (params.mode !== undefined) run.mode = Number(params.mode) || 0;
      return {
        code: 0,
        data: {
          competeType: 1,
          edition: 2,
          fromDb: false,
          gameId,
          id: 100000 + gameId,
          isClear: run.isClear,
          isPassAllLevel: run.isPassAllLevel,
          isVip: 0,
          levelId: run.levelId,
          levelProgress: 0,
          maxLevel,
          mode: Number(params.mode) || run.mode || 0,
          score: run.score,
          star: run.star,
          startTime: Math.floor(Date.now() / 1000),
          userFirstName: firstName,
          userId: Number(user && user.userId) || 0,
          userLastName: name,
        },
        msg: "修改数据库信息!",
      };
    }

    case "game/finalCountdown": {
      // Seconds left in the practice window. Production returns a raw number; the
      // local replica keeps practice mode open indefinitely.
      return { code: 0, data: 1062815 };
    }

    case "checkPointer/getCheckPointer": {
      // Entering a level. The IDE only accepts code 83/87 here and reads the level to load
      // from data.levelId / data.stageId. The IDE sends the level it wants in currentPointer
      // (the map chip, or selectedPoint+1 for 下一关), so honour it -- mapping it through the
      // track's real stage table -- otherwise the header and the canvas disagree.
      const gameId = realGameId();
      const run = runState(gameId, userKey);
      const cfg = gameConfig(gameId);
      const maxLevel = maxLevelOf(gameId);
      const asked = Number(params.currentPointer);
      let levelId = Number.isFinite(asked) && asked >= 1
        ? Math.min(Math.trunc(asked), maxLevel)
        : (run.levelId || 1);
      let stageId = levelId;
      const stage = cfg && cfg.Mars_StageData && cfg.Mars_StageData[String(levelId)];
      if (stage && stage.stageId != null && Number.isFinite(Number(stage.stageId))) {
        stageId = Number(stage.stageId);
      }
      return {
        code: 87,
        data: {
          fromDb: true,
          gameId,
          id: 100000 + gameId,
          isClear: run.isClear,
          levelId,
          mode: Number(params.mode) || run.mode || 0,
          optimizeLine: 0,
          optimizeSteps: 0,
          score: run.score,
          stageId: String(stageId),
          star: run.star,
          startTime: Math.floor(Date.now() / 1000),
          userId: Number(user && user.userId) || 0,
        },
        msg: "查询成功",
      };
    }

    // Opening the level map (top-right "N / 120" counter or the 菜单 button). The IDE calls this
    // via getMenuInfo(); it opens the map ONLY on code "0" and stores the whole payload as
    // checkpointData, which the map reads as { currentCheckPointer, currentScore, gameDataList }.
    // Returning 83/87 here (as production does for a mid-course pointer) makes the IDE flip
    // menuFlag straight back to false, so clicking the counter appears to do nothing.
    // For a practice mirror every level is unlocked, so currentCheckPointer = maxLevel opens the
    // full 120-level map and lets the student jump straight to any 关卡.
    case "checkPointer/getPlayerCheckPointer": {
      const gameId = realGameId();
      const run = runState(gameId, userKey);
      const maxLevel = maxLevelOf(gameId);
      const history = run.history || {};
      const gameDataList = [];
      for (let i = 1; i <= maxLevel; i++) gameDataList.push({ levelId: i, score: history[i] || 0, star: history[i] || 0 });
      return {
        code: 0,
        data: {
          currentCheckPointer: maxLevel,
          currentScore: run.score || 0,
          gameDataList,
          gameId,
          userId: Number(user && user.userId) || 0,
          levelId: run.levelId || 1,
          stageId: String(run.levelId || 1),
          maxLevel,
        },
        msg: "查询成功",
      };
    }

    case "game/getAllStars": {
      const gameId = realGameId();
      const run = runState(gameId, userKey);
      return { code: 0, data: run.history || {}, msg: "OK" };
    }

    // Per-level authoring override. Production returns no data when a level has
    // no custom setup, and the IDE then falls back to GameConfig.
    case "game/queryGameLevelSetting":
      return { code: 0, msg: "获取关卡信息成功!" };

    case "game/insertGameLevelSetting":
      return { code: 0, msg: "保存成功!" };

    case "game/updateGameInfo": {
      const payload = decryptSubmit(ctx && ctx.rawBody != null ? ctx.rawBody : body);
      if (!payload) return { code: 17, msg: "Parameters not complete!" };
      const gameId = Number(payload.gameId) || realGameId();
      const run = runState(gameId, userKey);
      const levelId = Number(payload.levelId) || run.levelId || 1;
      const maxLevel = maxLevelOf(gameId);
      if (Number(payload.isClear) === 1) {
        const stars = Number(payload.star) || 0;
        run.history[levelId] = stars;
        if (stars > (run.star || 0)) run.star = stars;
        run.score = (run.score || 0) + stars;
        run.isClear = levelId >= maxLevel ? 2 : 1;
        // Advance only when the current level was actually cleared.
        if (levelId >= (run.levelId || 1)) run.levelId = Math.min(levelId + 1, maxLevel);
        run.isPassAllLevel = Number(run.levelId) >= maxLevel ? 1 : 0;
      }
      saveState();
      return {
        code: 0,
        data: { totalScore: run.score, isPassAllLevel: run.isPassAllLevel },
        msg: "获取关卡信息成功!",
      };
    }

    default:
      return null;
  }
}

// ------------------------------------------------------------------ cookies

function parseCookies(req) {
  const out = {};
  const raw = String((req && req.headers && req.headers.cookie) || "");
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}


