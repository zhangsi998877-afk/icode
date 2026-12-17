"use strict";
/**
 * Local replica backend for the ICode learn_2026 contest platform.
 *
 * Serves:
 *   - the byte-identical production bundle from app/public (static assets)
 *   - a same-origin implementation of every endpoint the recovered Vue client calls
 *   - a byte-identical mirror of the real exercise IDE (ide.icode.org.cn), served from its own
 *     origin (see IDE_ORIGIN) together with the 120-level GameConfig payloads per track
 *
 * Zero external dependencies: node app/start.js
 */

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA = path.join(ROOT, "data");
const ideMirror = require("./ide");
const store = require("./store");
store.installProcessGuards("portal");
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
// Deployment overrides. A new machine should be able to pick its own ports without editing
// this file: set ICODE_PORT / ICODE_IDE_PORT / ICODE_HOST in the environment (or in
// deploy.local.cmd) and they win over config.json. config.json stays the checked-in default.
require("./deploy-config").applyToConfig(CONFIG, process.env);
// The real IDE is a separate origin in production (ide.icode.org.cn). It is mirrored here on its
// own port so it also sits at "/" locally: its vue-router runs in history mode with routes
// /, /errorMsg, /checkLang, /chooseMode and /:cid/:data, so hosting it under a path prefix
// (/ide/) matches nothing and renders an empty router-view.

// ---- LAN reachability ------------------------------------------------------
// CONFIG.host is the bind address (0.0.0.0 = every interface, so other students on the LAN can
// reach the portal/IDE). Generated URLs (IDE redirect, absolute asset URLs) must NOT use 0.0.0.0;
// they use PUBLIC_HOST: an explicit config override, else the auto-detected LAN IPv4, else host.
function detectLanIPv4() {
  const os = require("node:os");
  const ifaces = os.networkInterfaces();
  const candidates = [];
  for (const list of Object.values(ifaces)) {
    for (const ni of list || []) {
      if (ni.family !== "IPv4" || ni.internal) continue;
      candidates.push(ni.address);
    }
  }
  // Prefer RFC1918 192.168.x.x (typical home/office LAN) over virtual adapters (172.x VMware/VirtualBox).
  const priv = candidates.filter((a) => /^192\.168\./.test(a));
  return priv[0] || candidates[0] || null;
}
const _pub = (CONFIG.publicHost && CONFIG.publicHost !== "auto") ? CONFIG.publicHost : (detectLanIPv4() || CONFIG.host);
const PUBLIC_HOST = (CONFIG.host === "0.0.0.0" || CONFIG.host === "::") ? _pub : CONFIG.host;
const IDE_PORT = Number((CONFIG.ide || {}).port) || 8081;
const IDE_ORIGIN = "http://" + PUBLIC_HOST + ":" + IDE_PORT;
const SEED = JSON.parse(fs.readFileSync(path.join(DATA, "seed.json"), "utf8"));
// Real payloads captured verbatim from https://service.icode.org.cn (see evidence/21-live-payloads).
// Served unmodified except for asset-host localization, so response shapes match production exactly.
const LIVE = {
  channels: JSON.parse(fs.readFileSync(path.join(DATA, "live", "channels.json"), "utf8")),
  games: JSON.parse(fs.readFileSync(path.join(DATA, "live", "games.json"), "utf8")),
  schools: JSON.parse(fs.readFileSync(path.join(DATA, "live", "schools.json"), "utf8")),
};
// Real game/queryGameInfo payloads for every mirrored track (tools/fetch-gameinfo.mjs -> ide-live/gameinfo.json).
// LIVE.games only covers the six 261177xx learn-platform rows; GAMEINFO is the complete 41-track capture
// and supplies the production gameName / aliasName / maxLevel / gameMode / id / startTime / endTime so the
// IDE header and level counter match production exactly (e.g. 26137711 renders the full
// "第八届ICode国际青少年编程竞赛全球总决赛（Python小学组）" title instead of the raw event label).
let GAMEINFO = {};
try {
  GAMEINFO = JSON.parse(fs.readFileSync(path.join(ROOT, "..", "ide-live", "gameinfo.json"), "utf8"));
} catch (e) {
  GAMEINFO = {};
}
const LEVELS = JSON.parse(fs.readFileSync(path.join(DATA, "levels.json"), "utf8"));
const RUNTIME_PATH = path.join(DATA, "runtime.json");

// local python judge (used by the python practice tracks)
let PY_BIN = null;
for (const cand of [["python"], ["py", "-3"], ["python3"]]) {
  try {
    // windowsHide:true (CREATE_NO_WINDOW): the server usually runs without a console,
    // so probing for python.exe without it flashes a black cmd window on startup.
    const probe = spawnSync(cand[0], [...cand.slice(1), "--version"], { encoding: "utf8", timeout: 5000, windowsHide: true });
    if (probe.status === 0 || /Python/i.test(probe.stdout || probe.stderr || "")) { PY_BIN = cand; break; }
  } catch { /* try next */ }
}
function runPython(code, stdin, timeoutMs) {
  if (!PY_BIN) return { error: "本机未检测到 Python，无法运行 Python 赛道判题" };
  const r = spawnSync(PY_BIN[0], [...PY_BIN.slice(1), "-c", code], {
    input: stdin, encoding: "utf8", timeout: timeoutMs || 4000, windowsHide: true,
  });
  if (r.error) return { error: "Python 运行失败: " + r.error.message };
  return { stdout: (r.stdout || "").trim(), stderr: (r.stderr || "").trim(), timedOut: !!r.error };
}

const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".eot": "application/vnd.ms-fontobject",
  ".map": "application/json; charset=utf-8", ".mp3": "audio/mpeg", ".mp4": "video/mp4",
  ".pdf": "application/pdf", ".txt": "text/plain; charset=utf-8",
};

// ---------------------------------------------------------------- state

function loadRuntime() {
  // A corrupt runtime.json used to fall straight back to the seed accounts, which silently
  // wiped every registered student. readJsonSafe() first tries <file>.bak, so a torn write
  // recovers the previous good state instead of the empty one.
  const seedState = {
    users: SEED.users.map((u) => ({ ...u })),
    eventUsers: SEED.eventUsers.map((e) => ({ ...e })),
    scores: SEED.scores.map((s) => ({ ...s })),
    sessions: {},
    verifyCodes: {},
    progress: {},
    counters: { userId: 20000 },
  };
  const loaded = store.readJsonSafe(RUNTIME_PATH, null);
  if (loaded.data) {
    if (loaded.recoveredFrom) console.log("  [store] runtime.json recovered from " + path.basename(loaded.recoveredFrom));
    return loaded.data;
  }
  const fresh = {
    users: SEED.users.map((u) => ({ ...u })),
    eventUsers: SEED.eventUsers.map((e) => ({ ...e })),
    scores: SEED.scores.map((s) => ({ ...s })),
    sessions: {},
    verifyCodes: {},
    progress: {},
    counters: { userId: 20000 },
  };
  return fresh;
}
let DB = loadRuntime();
if (!fs.existsSync(RUNTIME_PATH)) saveRuntime();
if (!DB.progress) DB.progress = {};
// Normalize collection fields. runtime.json is the on-disk state; if an older write (or a partial
// edit) persisted a collection as a non-array object, the .push()/.map() calls below (auto-enrol on
// register, scoreboard, etc.) would throw. Coerce every known collection back to an array so a
// fresh student can always register and be auto-enrolled.
for (const key of ["users", "eventUsers", "scores"]) {
  if (!Array.isArray(DB[key])) DB[key] = DB[key] && typeof DB[key] === "object" ? Object.values(DB[key]) : [];
}
if (!DB.sessions || typeof DB.sessions !== "object") DB.sessions = {};
if (!DB.verifyCodes || typeof DB.verifyCodes !== "object") DB.verifyCodes = {};

function saveRuntime() {
  try {
    store.writeJsonAtomic(RUNTIME_PATH, JSON.stringify(DB, null, 2));
  } catch (err) {
    console.error("[store] runtime save failed:", err && err.message);
  }
}
const md5 = (s) => crypto.createHash("md5").update(String(s), "utf8").digest("hex");

// ---------------------------------------------------------------- helpers

function ok(data, extra) { return { code: 0, ...(extra || {}), data }; }
function okStr(data, extra) { return { code: "0", ...(extra || {}), data }; }
function fail(code, msg, extra) { return { code, msg: msg || "", ...(extra || {}) }; }

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    let oversize = false;
    req.on("data", (c) => {
      size += c.length;
      if (size > 4 * 1024 * 1024) { oversize = true; req.destroy(); return; }
      chunks.push(c);
    });
    // Resolve in every case: a promise that never settles leaks the request handler
    // (and its captured state) for the lifetime of the process.
    req.on("end", () => resolve(oversize ? "" : Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => resolve(""));
    req.on("aborted", () => resolve(""));
  });
}

// Parse urlencoded + qs-string bodies the way qs.stringify would emit them,
// plus JSON bodies, so request shapes match what the client sends.
function parseBody(raw, contentType) {
  if (!raw) return {};
  const ct = String(contentType || "");
  if (ct.includes("application/json")) {
    try { return JSON.parse(raw); } catch { return {}; }
  }
  const out = {};
  for (const [k, v] of new URLSearchParams(raw)) {
    if (k.endsWith("[]")) {
      const key = k.slice(0, -2);
      out[key] = out[key] || [];
      out[key].push(v);
    } else out[k] = v;
  }
  return out;
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const jar = {};
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0) jar[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return jar;
}

function currentUser(req) {
  const sid = parseCookies(req).icode_local_sid;
  if (!sid) return null;
  const s = DB.sessions[sid];
  if (!s) return null;
  const u = DB.users.find((x) => x.userId === s.userId);
  return u || null;
}

function setSessionCookie(res, sid) {
  res.setHeader("Set-Cookie",
    `icode_local_sid=${encodeURIComponent(sid)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${60 * 60 * 24 * 30}`);
}

// ---------------------------------------------------------------- domain lookups

const firstEvent = () => Object.values(SEED.events)[0];

// The learn_2026 bundle is the wrc_learn platform build: its components request the event by the
// build-time eventCode (240522) rather than by channel name, and expect a "channel" field they can
// use as the sessionStorage key. Map that platform eventCode (and any eventCode we have captured)
// onto the local event so the whole SPA - login, game list, "enter game" button - works locally.
const EVENTCODE_ALIAS = { 240522: "learn_2026" };
const LIVE_CHANNEL_BY_EVENT = Object.fromEntries(
  Object.entries(LIVE.channels).map(([name, e]) => [String(e.eventCode), name]),
);
function resolveEventParam(param) {
  const key = String(param || "");
  if (!key) return null;
  if (LIVE.channels[key]) return LIVE.channels[key];
  if (SEED.events && SEED.events[key]) return SEED.events[key];
  // eventCode -> channel alias
  const alias = EVENTCODE_ALIAS[key];
  if (alias && LIVE.channels[alias]) return LIVE.channels[alias];
  // any captured channel whose real eventCode matches
  const byCode = Object.values(LIVE.channels).find((c) => String(c.eventCode) === key);
  if (byCode) return byCode;
  // match our seeded eventCode
  const seeded = Object.values(SEED.events || {}).find((c) => String(c.eventCode) === key);
  if (seeded) return seeded;
  return null;
}

// Production gates entry on `now > gameEndTime` (userIndex.vue setTime()), and `now` comes
// entirely from foo/getTime. Practice mode therefore shifts the server clock instead of
// rewriting the event payload, so event/gameInfo responses stay byte-faithful to production.
function practiceTargetTime() {
  const p = CONFIG.practice || {};
  if (p.clockTarget) return toEpoch(p.clockTarget);
  // Fall back to the midpoint of the real window of the configured practice channel.
  const ev = LIVE.channels[p.practiceChannel || "learn_2026"];
  if (!ev) return 0;
  const start = toEpoch(ev.startTime);
  const end = toEpoch(ev.endTime);
  return start && end ? Math.floor((start + end) / 2) : start || end;
}

function practiceClockShift() {
  const p = CONFIG.practice || {};
  if (!p.alwaysOpen) return 0;
  const target = practiceTargetTime();
  if (!target) return 0;
  return target - Math.floor(Date.now() / 1000);
}

function toEpoch(value) {
  if (!value) return 0;
  const t = Date.parse(String(value).replace(" ", "T"));
  return Number.isNaN(t) ? 0 : Math.floor(t / 1000);
}

// Rewrite absolute production asset URLs onto this local origin so the
// replica runs with no outbound network access.
function localizeAssetUrl(value) {
  if (typeof value !== "string") return value;
  if (!/^https?:\/\/(www\.)?c\.icode\.org\.cn\//i.test(value)) return value;
  const rest = value.replace(/^https?:\/\/(www\.)?c\.icode\.org\.cn\//i, "");
  return "http://" + PUBLIC_HOST + ":" + CONFIG.port + "/" + rest;
}

function localizeEventAssets(ev) {
  if (!ev) return ev;
  const out = { ...ev };
  if (out.bgImg && !/^https?:\/\//i.test(out.bgImg)) {
    out.bgImg = localizeAssetUrl("https://c.icode.org.cn/statics/assets/backgrounds/std_bg_" + out.bgImg + ".jpg");
  } else {
    out.bgImg = localizeAssetUrl(out.bgImg);
  }
  if (out.url && out.url.includes("c.icode.org.cn")) out.url = localizeAssetUrl(out.url);
  return out;
}

function decorateEvent(ev) {
  if (!ev) return ev;
  const out = localizeEventAssets(ev);
  // Local practice keeps signup reachable so the whole flow can be exercised.
  if (CONFIG.practice && CONFIG.practice.showSignup) {
    out.registerOpen = true;
    out.signUpBtn = true;
    out.autoRegister = 1;
    out.status = 1;
  }
  return out;
}

function gamesForEvent() { return SEED.games.slice(); }

function gameById(gameId) {
  const id = Number(gameId);
  return SEED.games.find((g) => g.gameId === id) || null;
}

function userByAccount(account) {
  if (!account) return null;
  const a = String(account).trim().toLowerCase();
  return DB.users.find((u) => (u.email || "").toLowerCase() === a || (u.mobile || "") === a) || null;
}

function enrolmentFor(userId, eventCode, gameId) {
  return DB.eventUsers.find((e) =>
    e.userId === userId && (!eventCode || e.eventCode === eventCode) &&
    (gameId == null || e.gameId === Number(gameId))) || null;
}

function scoreFor(gameId, userId) {
  return DB.scores.find((s) => s.gameId === Number(gameId) && s.userId === userId) || null;
}

function leaderboardRows(gameId, areaId) {
  let rows = DB.scores.filter((s) => s.gameId === Number(gameId));
  if (areaId != null && areaId !== "" && areaId !== "undefined") {
    rows = rows.filter((s) => String(s.areaId) === String(areaId));
  }
  return rows.sort((a, b) => b.score - a.score);
}

function schoolLeaderboard(eventCode) {
  const map = new Map();
  for (const s of DB.scores) {
    const key = s.schoolName || "-";
    const cur = map.get(key) || { schoolName: key, score: 0, userCount: 0, areaId: s.areaId };
    cur.score += s.score;
    cur.userCount += 1;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.score - a.score).map((r, i) => ({ ...r, rank: i + 1 }));
}

function paginate(rows, pageStart, pageSize) {
  const start = Math.max(0, Number(pageStart) || 0);
  const size = Math.max(1, Math.min(200, Number(pageSize) || 10));
  return { slice: rows.slice(start, start + size), total: rows.length };
}

// ---------------------------------------------------------------- practice portal

// The training catalog is derived once (tools/build-catalog.mjs) from the mirrored live
// channels + every mirrored GameConfig, so it always matches what the IDE can actually load.
const CATALOG = JSON.parse(fs.readFileSync(path.join(DATA, "catalog.json"), "utf8"));
const CATALOG_TRACKS = new Map(CATALOG.tracks.map((t) => [t.gameId, t]));
const CATALOG_GROUPS = new Map(CATALOG.groups.map((g) => [g.key, g]));

function catalogTrack(gameId) { return CATALOG_TRACKS.get(Number(gameId)) || null; }
function catalogGroup(key) { return CATALOG_GROUPS.get(String(key)) || null; }

// Grade -> 组别. The band a grade falls into is exactly how the competition splits its groups
// (小学低年级 1-3, 小学高年级 4-6, 初中/高中 7-12), so a student's grade alone picks the group.
function autoAssignGroup(grade, languageKey) {
  const g = Math.min(12, Math.max(1, Number(grade) || 4));
  const lang = ["blockly", "python", "cpp"].includes(languageKey) ? languageKey : "python";
  let bands = CATALOG.groups.filter((x) => x.language === lang && !x.isOpen);
  if (!bands.length) bands = CATALOG.groups.filter((x) => !x.isOpen);
  return bands.find((x) => g >= x.gradeMin && g <= x.gradeMax) || bands[0] || null;
}

// Existing accounts (the seeded ones and any already registered) get their group derived on the
// fly the first time they open the portal, so nobody lands in "no group".
function ensureGroup(u) {
  const language = ["blockly", "python", "cpp"].includes(u.language) ? u.language : "python";
  let group = catalogGroup(u.practiceGroup);
  if (!group) {
    group = autoAssignGroup(u.grade, language);
    if (group) { u.practiceGroup = group.key; if (!u.language) u.language = group.language; saveRuntime(); }
  }
  return group;
}

function portalGroupPayload(group) {
  if (!group) return null;
  return {
    key: group.key, label: group.label, language: group.language, languageLabel: group.languageLabel,
    gradeMin: group.gradeMin, gradeMax: group.gradeMax, primaryTrackId: group.primaryTrackId,
    trackIds: group.trackIds, totalLevels: group.totalLevels, knowledgeIndex: group.knowledgeIndex,
  };
}

// Rebuild the IDE launch URL against PUBLIC_HOST (the LAN-visible origin) instead of the
// catalog's baked-in 127.0.0.1, so a student opening the portal from another machine is sent to
// an IDE they can actually reach. Falls back to the catalog ideUrl if the track is malformed.
// The session cookie is host-scoped (ports are irrelevant to cookies). If a student opens the
// portal on 127.0.0.1 but the IDE link pointed at the LAN IP, the popup IDE would land on a
// different host, receive no cookie and silently run as the shared default user (userId 0) —
// breaking per-student progress. So build the IDE URL on the SAME host the request arrived on.
function hostFromReq(req) {
  const raw = String((req && req.headers && req.headers.host) || "").split(":")[0].trim().toLowerCase();
  if (!raw || raw === "0.0.0.0" || raw === "::" || raw === "[::]" || raw === "[::1]") return "";
  if (!/^[a-z0-9.-]+$/.test(raw)) return "";
  return raw;
}
function ideUrlFor(t, host, userId) {
  if (!t) return null;
  const h = host || PUBLIC_HOST;
  const uid = userId == null ? "" : String(userId).trim();
  return "http://" + h + ":" + IDE_PORT +
    "/?highLevel=1&mode=" + encodeURIComponent(t.mode == null ? 0 : t.mode) +
    "&game=" + encodeURIComponent(t.gameId) +
    "&channel=" + encodeURIComponent(t.channel || "") +
    // Hand the account to the IDE so its level pointer, stars and editor
    // drafts are filed under that account even if the session cookie cannot
    // reach the IDE host (direct IDE link, shared classroom PC, host change).
    (uid && /^\d+$/.test(uid) && uid !== "0" ? "&userId=" + encodeURIComponent(uid) : "");
}

// The IDE origin for THIS request. Same host the student reached the portal
// on, so the session cookie (host-scoped, port-agnostic) is also sent to the
// IDE and the run is filed under the account instead of the anonymous bucket.
function ideOriginFor(req) {
  const h = hostFromReq(req);
  return "http://" + (h || PUBLIC_HOST) + ":" + IDE_PORT;
}

// A track plus this account's real progress. percent is completed levels / total levels.
function portalTrackPayload(t, userId, progressMap, host) {
  if (!t) return null;
  const prog = progressMap ? progressMap[t.gameId]
    : (userId ? ideMirror.progressFor(userId)[t.gameId] : null);
  return {
    gameId: t.gameId, mode: t.mode, language: t.language, languageLabel: t.languageLabel,
    groupKey: t.groupKey, groupLabel: t.groupLabel, aliasName: t.aliasName,
    channel: t.channel, eventCode: t.eventCode, eventTitle: t.eventTitle,
    levelCount: t.levelCount, firstLevel: t.firstLevel, lastLevel: t.lastLevel,
    isTrainingPlatform: t.isTrainingPlatform, playable: t.playable === true, ideUrl: ideUrlFor(t, host, userId),
    progress: prog ? {
      levelId: prog.levelId, star: prog.star, score: prog.score,
      isPassAllLevel: prog.isPassAllLevel, doneCount: prog.doneCount, maxLevel: prog.maxLevel,
      percent: prog.maxLevel ? Math.round((prog.doneCount / prog.maxLevel) * 100) : 0,
    } : null,
  };
}

// ---------------------------------------------------------------- API

async function handleApi(req, res, url, params, body) {
  const route = url.pathname.replace(/^\/+/, "");
  const user = currentUser(req);
  const p = CONFIG.practice || {};

  switch (route) {
    // ---- infrastructure
    case "foo/getTime":
      return { raw: Math.floor(Date.now() / 1000) + practiceClockShift() };

    case "event/getEvent": {
      const raw = String(params.channel || params.eventCode || "");
      const ev = resolveEventParam(raw);
      if (!ev) return fail(120, "该活动未配置！");
      const out = decorateEvent(ev);
      // The wrc_learn bundle uses eventInfo.channel as the sessionStorage key for the login slot,
      // so it must be a stable non-empty string. Keep the requested channel name when the caller
      // supplied one, otherwise fall back to the resolved event's own channel.
      if (typeof out.channel !== "string" || !out.channel) {
        out.channel = (params.channel && LIVE.channels[params.channel]) ? String(params.channel)
          : (ev.channel && typeof ev.channel === "string" ? ev.channel
          : (LIVE_CHANNEL_BY_EVENT[String(ev.eventCode)] || String(ev.eventCode)));
      }
      return ok(out);
    }

    // ---- auth
    case "user/channel/userLogin": {
      const account = body.email || body.account;
      const u = userByAccount(account);
      if (!u) return fail(400, "账号不存在");
      const okPw = u.password === body.password || md5(u.password) === String(body.password || "").toLowerCase();
      if (!okPw) return fail(401, "密码错误");
      const sid = crypto.randomBytes(24).toString("hex");
      DB.sessions[sid] = { userId: u.userId, createdAt: Date.now() };
      saveRuntime();
      setSessionCookie(res, sid);
      const loginEvent = resolveEventParam(body.eventCode || body.channel);
      const eventCode = (loginEvent && loginEvent.eventCode) || body.eventCode || firstEvent().eventCode;
      // Practice mode: enrol the account into the first track of the resolved event on first login
      // so every account can reach the game list and the "enter game" button without a signup detour.
      if (!enrolmentFor(u.userId, eventCode) && (CONFIG.practice || {}).autoEnroll && loginEvent) {
        const game = (loginEvent.eventGames || [])[0];
        if (game) {
          DB.eventUsers.push({
            userId: u.userId, eventCode: loginEvent.eventCode, eventId: loginEvent.id,
            gameId: game.gameId, competeType: 0, confirmed: true,
          });
          saveRuntime();
        }
      }
      if (!enrolmentFor(u.userId, eventCode)) return fail(120, "该账号未报名此活动");
      return okStr({ userId: u.userId });
    }

    // Finals registration login (2026_final/login.vue). Verifies the account against the
    // event signup list and returns the participant record the confirm-info page binds to.
    case "event/userLogin": {
      const u = userByAccount(body.email || body.account);
      if (!u) return fail(400, "账号不存在");
      const okPw = u.password === body.password || md5(u.password) === String(body.password || "").toLowerCase();
      if (!okPw) return fail(401, "密码错误");
      const signupCode = String(body.eventCode || "");
      let eu = signupCode ? enrolmentFor(u.userId, Number(signupCode)) : null;
      if (!eu && (CONFIG.practice || {}).autoEnroll && signupCode) {
        let ev = Object.values(LIVE.channels).find((c) => String(c.config && c.config.eventCodeSignUp) === signupCode);
        // The live API leaves config.eventCodeSignUp empty for 2026_final, so the client sends
        // "undefined". Fall back to the configured finals channel to keep the flow exercisable.
        if (!ev && signupCode !== "undefined" && signupCode !== "") {
          const fb = LIVE.channels[(CONFIG.practice || {}).finalsChannel || "2026_final"];
          if (fb && String(fb.eventCode) === signupCode) ev = fb;
        }
        if (!ev && signupCode === "undefined") ev = LIVE.channels[(CONFIG.practice || {}).finalsChannel || "2026_final"];
        const game = ev && (ev.eventGames || [])[0];
        if (game) {
          DB.eventUsers.push({
            userId: u.userId, eventCode: Number(signupCode), eventId: ev.id,
            gameId: game.gameId, competeType: 0, confirmed: false,
          });
          saveRuntime();
          eu = enrolmentFor(u.userId, Number(signupCode));
        }
      }
      if (!eu) return fail(120, "该账号未报名此活动");
      const sid = crypto.randomBytes(24).toString("hex");
      DB.sessions[sid] = { userId: u.userId, createdAt: Date.now() };
      saveRuntime();
      setSessionCookie(res, sid);
      return okStr({
        userId: u.userId, gameId: eu.gameId,
        schoolName: u.schoolName, userFirstName: u.firstName,
        userGrade: u.grade, mobile: u.mobile, userAccount: u.email,
      });
    }

    case "user/logout": {
      const sid = parseCookies(req).icode_local_sid;
      if (sid) { delete DB.sessions[sid]; saveRuntime(); }
      res.setHeader("Set-Cookie", [
        "icode_local_sid=; Path=/; HttpOnly; Max-Age=0",
        // Drop the account hand-off cookie too, so the next sign-in as a
        // different student never inherits the previous account's IDE state.
        "icode_local_uid=; Path=/; Max-Age=0",
      ]);
      return okStr(null);
    }

    case "user/queryUserInfo": {
      if (!user) return fail(5, "用户信息缺失!");
      return okStr({
        userId: user.userId, firstName: user.firstName, userName: user.firstName,
        email: user.email, mobile: user.mobile, grade: user.grade, age: user.age,
        schoolName: user.schoolName, schoolCnName: user.schoolCnName,
        areaId: user.areaId, userArea: user.userArea, orgId: user.orgId || 0,
      });
    }

    case "user/channel/wrcIdentity": return okStr({ id: 0, name: "local" });
    case "user/getWrcUserInfo": return user ? okStr({ userId: user.userId, firstName: user.firstName }) : fail(5, "用户信息缺失!");
    case "israel/user/access": return okStr({ access: true });
    case "israel/user/guest": return okStr({ guest: true });

    // ---- event enrolment
    case "event/getEventUser": {
      if (!user) return fail(5, "用户信息缺失!");
      const channel = String(params.channel || "");
      const channelEvent = resolveEventParam(channel || params.eventCode) || null;
      // Key enrolment on the resolved event's real eventCode so the record the client stores
      // (sessionStorage gameId + this response) always agrees with what gameStateCheck queries.
      const eventCode = (channelEvent && channelEvent.eventCode)
        || params.eventCode || firstEvent().eventCode;
      // The student's own group decides which track they practise. Production
      // returns the ENROLLED track for this account (26117712 / Python中学组),
      // not the first track of the event, and the client builds the IDE link
      // from gameId + mode, so the wrong track means the wrong language.
      const group = ensureGroup(user);
      const groupGameId = group && (group.playableTrackIds || [])[0] ? Number(group.playableTrackIds[0]) : 0;
      let eu = enrolmentFor(user.userId, eventCode, params.gameId);
      // Practice mode: enrol the local account into any real captured channel on first visit so
      // every channel is explorable without walking the signup form each time.
      if (!eu && (CONFIG.practice || {}).autoEnroll && channelEvent) {
        const game = (channelEvent.eventGames || [])[0];
        if (game) {
          DB.eventUsers.push({
            userId: user.userId, eventCode: channelEvent.eventCode, eventId: channelEvent.id,
            gameId: groupGameId || game.gameId, competeType: 0, confirmed: true,
          });
          saveRuntime();
          eu = enrolmentFor(user.userId, eventCode, params.gameId);
        }
      }
      if (!eu) return fail(5, "未找到报名信息");
      // Keep the stored enrolment in step with the student's group so the
      // portal card, the event record and the IDE all point at the same track.
      const enrolledGameId = groupGameId || Number(eu.gameId);
      if (groupGameId && Number(eu.gameId) !== groupGameId) {
        eu.gameId = groupGameId;
        saveRuntime();
      }
      const track = catalogTrack(enrolledGameId);
      const prog = ideMirror.progressFor(user.userId)[enrolledGameId] || null;
      const name = user.firstName || user.lastName || "";
      // Production shape (evidence/41-live-account/login-calls.json).
      return ok({
        id: Number(eu.id) || (5000000 + Number(user.userId)),
        userId: user.userId,
        eventId: eu.eventId,
        gameId: enrolledGameId,
        userGrade: Number(user.grade) || 0,
        levelProgress: prog ? Math.max(0, (prog.levelId || 1) - 1) : 0,
        userFirstName: name,
        schoolId: Number(user.schoolId) || 0,
        schoolName: user.schoolName || "",
        status: 1,
        mode: track && track.mode != null ? track.mode : 0,
        signStatus: true,
        signTime: 24,
        extraInfo: "",
        userName: name,
      }, { eventCode: eu.eventCode, competeType: eu.competeType, confirmed: eu.confirmed });
    }

    case "event/userSignUp": {
      if (!user) return fail(5, "用户信息缺失!");
      const eventCode = body.eventCode || firstEvent().eventCode;
      const gameId = Number(body.gameId);
      if (enrolmentFor(user.userId, eventCode, gameId)) return fail(1, "已报名");
      DB.eventUsers.push({
        eventCode, userId: user.userId, gameId, competeType: 0,
        confirmed: 1, registeredAt: new Date().toISOString(),
      });
      if (!scoreFor(gameId, user.userId)) {
        DB.scores.push({
          gameId, userId: user.userId, userName: user.firstName,
          schoolName: user.schoolName, areaId: user.areaId, score: 0,
          updatedAt: new Date().toISOString(),
        });
      }
      saveRuntime();
      return okStr({ gameId });
    }

    case "event/updateEventUser": return okStr({ updated: true });

    // ---- game
    case "game/queryGameInfo": {
      const gid = String(params.gameId || "");
      const real = LIVE.games[gid];
      if (real) return { ...ok(real), msg: "OK" };
      // Complete real capture for every mirrored track. Prefer it over the synthetic catalog row so the
      // IDE header, level counter and mode match production byte-for-byte (gameName / aliasName / maxLevel).
      const gi = GAMEINFO[gid];
      if (gi) {
        return {
          ...ok({
            gameId: Number(gi.gameId ?? gid),
            gameName: gi.gameName,
            aliasName: gi.aliasName,
            gameMode: gi.gameMode,
            maxLevel: gi.maxLevel,
            gameLevel: gi.gameLevel ?? 0,
            startTime: gi.startTime ?? 0,
            endTime: gi.endTime ?? 4102444800000,
            gameType: gi.gameType ?? 1,
            camera: !!gi.camera,
            signType: !!gi.signType,
            id: gi.id ?? (100000 + Number(gid)),
          }),
          msg: "OK",
        };
      }
      // Every mirrored track must boot, not just the six live-game rows. When this endpoint
      // answers code 17 (or 95) the IDE treats it as "game unavailable" and hard-navigates to
      // https://home.icode.org.cn/index, so an unknown-but-mirrored game would eject the student
      // out of the exercise. Answer every catalog track with the same shape LIVE.games uses,
      // with maxLevel taken from the real GameConfig so the header shows the true level count.
      const ct = catalogTrack(gid);
      if (ct) {
        return {
          ...ok({
            gameId: ct.gameId, gameName: ct.eventTitle || ct.aliasName, aliasName: ct.aliasName,
            gameMode: ct.mode, maxLevel: ct.levelCount, gameLevel: 0,
            startTime: 0, endTime: 4102444800, gameType: 1,
            camera: false, signType: false, id: 100000 + ct.gameId,
          }),
          msg: "OK",
        };
      }
      const g = gameById(params.gameId);
      if (!g) return fail(17, "参数缺失!");
      return ok(g);
    }

    case "game/queryUserGameScore": {
      if (!user) return fail(5, "用户信息缺失!");
      // Production returns code 0 with a full record even for a student who has
      // never played: a fresh account has score 0, not "no score". The portal
      // component treats any code other than "0" as "session expired" and puts
      // a full-screen mask over the page, which locked brand-new students out
      // of the "enter the event" button. Zero-filled is the honest answer.
      const gameId = Number(params.gameId);
      const s = scoreFor(gameId, user.userId);
      const prog = ideMirror.progressFor(user.userId)[gameId] || null;
      const now = Date.now();
      return ok({
        createTime: s ? (s.createTime || now) : now,
        updateTime: s ? (s.updateTime || now) : now,
        gameId,
        optimizeLines: s ? (s.optimizeLines || 0) : 0,
        optimizeSteps: s ? (s.optimizeSteps || 0) : 0,
        schoolId: user.schoolId || 0,
        schoolName: user.schoolName || s && s.schoolName || "",
        score: s ? (s.score || 0) : (prog ? prog.score || 0 : 0),
        userGrade: user.grade || 0,
        userId: String(user.userId),
        userName: s && s.userName || user.firstName || user.lastName || "",
        levelId: prog ? prog.levelId : 1,
      }, { msg: "获取关卡信息成功!" });
    }

    case "game/queryRankData": {
      if (CONFIG.rank && CONFIG.rank.personalOpen === false) return fail("132", "排行榜关闭");
      const { slice, total } = paginate(leaderboardRows(params.gameId, params.areaId), params.pageStart, params.pageSize);
      return okStr(slice.map((r, i) => ({
        rank: (Number(params.pageStart) || 0) + i + 1,
        userName: r.userName, score: r.score, schoolName: r.schoolName, userId: r.userId,
      })), { total });
    }

    case "rank/queryUserLeaderboard": {
      if (CONFIG.rank && CONFIG.rank.personalOpen === false) return fail("132", "排行榜关闭");
      const { slice, total } = paginate(leaderboardRows(params.gameId, params.areaId), params.pageStart, params.pageSize);
      return okStr(slice.map((r, i) => ({
        rank: (Number(params.pageStart) || 0) + i + 1,
        userName: r.userName, score: r.score, schoolName: r.schoolName, userId: r.userId,
      })), { total });
    }

    case "rank/querySchoolLeaderboard": {
      if (CONFIG.rank && CONFIG.rank.schoolOpen === false) return fail("132", "排行榜关闭");
      const { slice, total } = paginate(schoolLeaderboard(params.eventCode), params.pageStart, params.pageSize);
      return okStr(slice, { total });
    }

    case "user/checkGamePassword": {
      const expected = p.gamePassword || "8888";
      return String(params.password) === String(expected) ? ok({}) : fail(1, "密码错误");
    }

    case "user/enterGame": {
      if (!user) return fail(5, "用户信息缺失!");
      return okStr({ gameId: body.gameId, mode: body.mode, channel: body.channel });
    }

    case "user/queryUserGameMsg": return okStr({ isStartOrEnd: 1 });
    // The portal header reads data.firstName / data.userScore / data.totalLevel.
    // An empty array made every field undefined, so the student name, group and
    // score in the top bar came out empty.
    case "user/queryUserSchoolRanks": {
      if (!user) return fail(5, "用户信息缺失!");
      const gameId = Number(params.gameId) || 0;
      const prog = ideMirror.progressFor(user.userId)[gameId] || null;
      const s = scoreFor(gameId, user.userId);
      return okStr({
        userId: String(user.userId),
        firstName: user.firstName || user.lastName || "",
        lastName: user.lastName || "",
        userName: s && s.userName || user.firstName || "",
        schoolName: user.schoolName || "",
        areaId: user.areaId || 0,
        userScore: s ? (s.score || 0) : (prog ? prog.score || 0 : 0),
        totalLevel: prog ? (prog.levelId || 1) - 1 : 0,
        gameId,
      });
    }

    // ---- registration helpers
    case "mobile/querySchoolMsg": {
      const q = String(params.schoolName || "").trim().toLowerCase();
      const real = LIVE.schools.map((s) => s.schoolName);
      const local = [...new Set(DB.users.map((u) => u.schoolName).filter(Boolean))];
      const all = [...new Set([...real, ...local])];
      return okStr(q ? all.filter((s) => s.toLowerCase().includes(q)) : all);
    }

    case "sms/sendMsg": {
      const account = body.account || "";
      if (!account) return fail(10, "缺少账号");
      const code = String(Math.floor(100000 + Math.random() * 900000));
      DB.verifyCodes[account] = { code, at: Date.now() };
      saveRuntime();
      // Local practice returns the code so the flow is usable offline.
      return okStr({ verifyCode: code, hint: "本地练习模式：验证码为 " + code });
    }

    case "sms/userRegister": {
      const account = body.email || "";
      if (userByAccount(account)) return fail(41, "用户已存在");
      const rec = DB.verifyCodes[account];
      if (!rec || String(rec.code) !== String(body.verifyCode)) return fail(9, "验证码错误");
      const userId = ++DB.counters.userId;
      DB.users.push({
        userId, account, email: account, password: body.password,
        firstName: body.firstName, grade: Number(body.grade) || 1, age: (Number(body.grade) || 1) + 6,
        schoolName: body.schoolCnName, schoolCnName: body.schoolCnName,
        areaId: Number(body.userArea) || 86, mobile: "", userArea: Number(body.userArea) || 1, orgId: 0,
      });
      saveRuntime();
      return okStr({ userId });
    }

    case "mobile/studentSignUp": {
      if (userByAccount(body.mobile)) return fail(41, "用户已存在");
      const rec = DB.verifyCodes[body.mobile];
      if (!rec || String(rec.code) !== String(body.verifyCode)) return fail(9, "验证码错误");
      const userId = ++DB.counters.userId;
      DB.users.push({
        userId, account: body.mobile, email: "", mobile: body.mobile, password: body.password,
        firstName: body.firstName, grade: Number(body.grade) || 1, age: (Number(body.grade) || 1) + 6,
        schoolName: body.schoolName, schoolCnName: body.schoolName,
        areaId: 86, mobile: body.mobile, userArea: 1, orgId: 0,
      });
      saveRuntime();
      return okStr({ userId });
    }

    case "mobile/sendMsg": {
      const account = body.account || body.mobile || "";
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (account) { DB.verifyCodes[account] = { code, at: Date.now() }; saveRuntime(); }
      return okStr({ verifyCode: code });
    }

    // ---- practice portal
    // Students register with a phone + password only: no SMS code, no identity check, no
    // contest signup. Their grade picks the 组别, the group's primary track is auto-enrolled,
    // and from then on the portal is just "pick a level, play it in the IDE, watch progress".
    case "portal/register": {
      const phone = String(body.phone || body.mobile || body.account || "").trim();
      const password = String(body.password || "");
      const name = String(body.name || body.firstName || "").trim();
      const grade = Math.min(12, Math.max(1, Number(body.grade) || 4));
      const language = ["blockly", "python", "cpp"].includes(body.language) ? body.language : "python";
      const schoolName = String(body.schoolName || body.school || "").trim() || "ICode 本地训练营";
      if (!/^\d{6,20}$/.test(phone)) return fail(10, "请输入正确的手机号");
      if (password.length < 4) return fail(11, "密码至少 4 位");
      if (!name) return fail(12, "请填写姓名");
      if (userByAccount(phone)) return fail(41, "该手机号已注册，请直接登录");
      const group = autoAssignGroup(grade, language);
      const primary = group ? catalogTrack(group.primaryTrackId) : null;
      const userId = ++DB.counters.userId;
      DB.users.push({
        userId, account: phone, email: "", mobile: phone, password,
        firstName: name, lastName: "", grade, age: grade + 6,
        schoolName, schoolCnName: schoolName,
        areaId: 86, userArea: 1, orgId: 0,
        language, practiceGroup: group ? group.key : null,
        createdAt: new Date().toISOString(),
      });
      if (primary) {
        DB.eventUsers.push({
          userId, eventCode: primary.eventCode, eventId: primary.eventId,
          gameId: primary.gameId, competeType: 0, confirmed: 1,
          registeredAt: new Date().toISOString(),
        });
      }
      const sid = crypto.randomBytes(24).toString("hex");
      DB.sessions[sid] = { userId, createdAt: Date.now() };
      saveRuntime();
      setSessionCookie(res, sid);
      return okStr({ userId, group: portalGroupPayload(group), primary: portalTrackPayload(primary, userId, null, hostFromReq(req)) });
    }

    case "portal/login": {
      const phone = String(body.phone || body.mobile || body.account || "").trim();
      const password = String(body.password || "");
      const u = userByAccount(phone);
      if (!u) return fail(400, "账号不存在，请先注册");
      const okPw = u.password === password || md5(u.password) === String(password).toLowerCase();
      if (!okPw) return fail(401, "密码错误");
      const sid = crypto.randomBytes(24).toString("hex");
      DB.sessions[sid] = { userId: u.userId, createdAt: Date.now() };
      saveRuntime();
      setSessionCookie(res, sid);
      const group = ensureGroup(u);
      return okStr({ userId: u.userId, group: portalGroupPayload(group) });
    }

    case "portal/me": {
      if (!user) return fail(5, "请先登录");
      const group = ensureGroup(user);
      const progress = ideMirror.progressFor(user.userId);
      return okStr({
        user: {
          userId: user.userId, phone: user.mobile || user.account, name: user.firstName,
          grade: user.grade, language: user.language || (group ? group.language : "python"),
          schoolName: user.schoolName,
        },
        group: portalGroupPayload(group),
        primary: group ? portalTrackPayload(catalogTrack(group.primaryTrackId), user.userId, progress, hostFromReq(req)) : null,
        progress,
      });
    }

    case "portal/logout": {
      const sid = parseCookies(req).icode_local_sid;
      if (sid) { delete DB.sessions[sid]; saveRuntime(); }
      res.setHeader("Set-Cookie", [
        "icode_local_sid=; Path=/; HttpOnly; Max-Age=0",
        "icode_local_uid=; Path=/; Max-Age=0",
      ]);
      return okStr(null);
    }

    // Whole training catalog (all 组别 / all 41 tracks / 2400 levels) with this account merged in.
    case "portal/catalog": {
      const uid = user ? user.userId : null;
      const progress = uid ? ideMirror.progressFor(uid) : {};
      const tracks = CATALOG.tracks.map((t) => portalTrackPayload(t, uid, progress, hostFromReq(req)));
      const groups = CATALOG.groups.map((g) => {
        const mine = g.trackIds.map((id) => tracks.find((t) => t.gameId === id)).filter(Boolean);
        return Object.assign({}, g, {
          tracks: mine,
          doneLevels: mine.reduce((n, t) => n + (t.progress ? t.progress.doneCount : 0), 0),
        });
      });
      return ok({ languages: CATALOG.languages, groups, totals: CATALOG.totals, knowledgeOutline: CATALOG.knowledgeOutline });
    }

    // Jump a student straight to any level of any track (used by the portal "第 N 关" links).
    case "portal/goto": {
      if (!user) return fail(5, "请先登录");
      const gameId = Number(params.gameId);
      const track = catalogTrack(gameId);
      if (!track) return fail(404, "未知训练赛道");
      const level = Math.min(track.levelCount, Math.max(1, Number(params.level) || 1));
      ideMirror.handleLocalControl(req, res, "_local/level", { gameId, level, userId: user.userId }, { db: DB });
      return ok({ gameId, level, ideUrl: ideUrlFor(track, hostFromReq(req), user.userId) });
    }

    // ---- local practice helper (replaces the external IDE the real site opens)
    // ---- 120-level local practice: level bank, progress, python judge ----
    case "practice/levels": {
      const gameId = String(params.gameId || "");
      const track = LEVELS.tracks[gameId];
      if (!track) return fail(404, "未知赛道 gameId=" + gameId);
      // strip answers/tests so the client never receives the solutions
      const levels = track.levels.map((l) => {
        const { answer, tests, ...pub } = l;
        return pub;
      });
      return ok({ gameId, aliasName: track.aliasName, kind: track.kind, maxLevel: LEVELS.maxLevel, levels });
    }
    case "practice/progress": {
      if (!user) return fail(5, "请先登录");
      const gameId = String(params.gameId || "");
      const rec = (DB.progress[gameId] || {})[user.userId] || { levels: {}, stars: 0, done: 0 };
      return ok({ gameId, done: rec.done || 0, stars: rec.stars || 0, levels: rec.levels || {} });
    }
    case "practice/check": {
      const gameId = String(params.gameId || "");
      const track = LEVELS.tracks[gameId];
      if (!track) return fail(404, "未知赛道");
      const levelId = Number(params.levelId);
      const level = track.levels.find((l) => l.id === levelId);
      if (!level) return fail(404, "未知关卡");
      let passed = false, detail = {};
      if (track.kind === "python") {
        const code = String(params.code || "");
        const results = [];
        for (const [stdin, expected] of level.tests) {
          const r = runPython(code, stdin);
          if (r.error) return fail(500, r.error);
          // Windows CPython emits CRLF; normalize before comparing.
          const norm = (v) => String(v).replace(/\r\n/g, "\n").replace(/\s+$/, "");
          const want = norm(expected), got = norm(r.stdout);
          const okOut = got === want;
          results.push({ stdin, expected: want, got, ok: okOut });
        }
        passed = results.every((r) => r.ok);
        detail = { results };
      } else if (track.kind === "blockly") {
        // params.order arrives already decoded when the body is JSON; accept a raw string too.
        let order = params.order;
        if (typeof order === "string") { try { order = JSON.parse(order || "[]"); } catch { order = []; } }
        if (!Array.isArray(order)) order = [];
        passed = order.length === level.answer.length && order.every((v, i) => v === level.answer[i]);
      } else {
        const choice = Number(params.choice);
        passed = choice === level.answer;
      }
      const stars = passed ? 3 : 0;
      return ok({ levelId, passed, stars, ...detail });
    }
    case "practice/saveProgress": {
      if (!user) return fail(5, "请先登录后再记录进度");
      const gameId = String(params.gameId || "");
      const track = LEVELS.tracks[gameId];
      if (!track) return fail(404, "未知赛道");
      const levelId = Number(params.levelId);
      const stars = Math.max(0, Math.min(3, Number(params.stars) || 0));
      if (!DB.progress[gameId]) DB.progress[gameId] = {};
      const rec = DB.progress[gameId][user.userId] || (DB.progress[gameId][user.userId] = { levels: {}, stars: 0, done: 0 });
      const prev = rec.levels[levelId] || 0;
      rec.levels[levelId] = Math.max(prev, stars);
      rec.stars = Object.values(rec.levels).reduce((a, b) => a + b, 0);
      rec.done = Object.keys(rec.levels).filter((k) => rec.levels[k] > 0).length;
      // score = stars earned out of max (120 levels x 3 stars) scaled to 1000
      const score = Math.round((rec.stars / (LEVELS.maxLevel * 3)) * 1000);
      let row = scoreFor(gameId, user.userId);
      if (row) row.score = Math.max(row.score, score);
      else row = { gameId: Number(gameId), userId: user.userId, userName: user.firstName, schoolName: user.schoolName, areaId: user.areaId, score, updatedAt: new Date().toISOString() }, DB.scores.push(row);
      row.updatedAt = new Date().toISOString();
      saveRuntime();
      return ok({ gameId, done: rec.done, stars: rec.stars, score: row.score });
    }
    case "practice/saveScore": {
      if (!user) return fail(5, "请先登录后再记录成绩");
      const gameId = Number(body.gameId);
      const game = gameById(gameId);
      if (!game) return fail(404, "游戏不存在");
      let score = Math.max(0, Math.min(1000, Number(body.score) || 0));
      let row = scoreFor(gameId, user.userId);
      if (row) row.score = Math.max(row.score, score);
      else {
        row = { gameId, userId: user.userId, userName: user.firstName,
                schoolName: user.schoolName, areaId: user.areaId, score,
                updatedAt: new Date().toISOString() };
        DB.scores.push(row);
      }
      row.updatedAt = new Date().toISOString();
      saveRuntime();
      return ok({ gameId, score: row.score, userName: row.userName, schoolName: row.schoolName });
    }

    default:
      return fail(404, "未实现的接口: " + route);
  }
}

// ---------------------------------------------------------------- static

function safeJoin(base, target) {
  const p = path.normalize(path.join(base, target));
  return p.startsWith(base) ? p : null;
}

// Static file cache. A level load pulls dozens of game assets (atlases, spine
// skeletons, music). Re-reading and re-sending every one of them on every
// request is what makes a classroom of students saturate a small host. The
// assets are content-addressed by the Cocos pipeline (UUID file names) and never
// change, so they are safe to cache hard; a conditional GET (ETag) keeps the
// browser cache authoritative and turns a repeat request into a cheap 304.
const STATIC_CACHE = new Map(); // path -> { buf, etag }
const STATIC_CACHE_MAX = 400;   // bounded memory, hot assets only
const IMMUTABLE_EXT = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".mp3", ".mp4", ".ogg", ".wav", ".ttf", ".woff", ".woff2", ".eot", ".skel", ".atlas", ".plist", ".bin"]);

function fileETag(st) { return '"' + String(st.size) + "-" + String(st.mtimeMs) + '"'; }

function sendFile(res, filePath, req) {
  let st;
  try { st = fs.statSync(filePath); } catch { st = null; }
  if (!st || !st.isFile()) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Not Found"); }
  // Re-stat on every request: the in-memory cache used to pin the bytes that
  // were on disk when the server started, so an edited .js/.css kept being
  // served (with the matching old ETag) until the process was restarted.
  // The stat is cheap and the file buffer is only re-read when it changed.
  const etag = fileETag(st);
  const entry = STATIC_CACHE.get(filePath);
  if (entry && entry.etag === etag) return finishStatic(res, req, filePath, entry.buf, entry.etag);
  fs.readFile(filePath, (err, buf) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Not Found"); }
    if (STATIC_CACHE.size >= STATIC_CACHE_MAX) STATIC_CACHE.clear();
    STATIC_CACHE.set(filePath, { buf, etag });
    finishStatic(res, req, filePath, buf, etag);
  });
}

function finishStatic(res, req, filePath, buf, etag) {
  const ext = path.extname(filePath).toLowerCase();
  const immutable = IMMUTABLE_EXT.has(ext);
  const headers = {
    "Content-Type": MIME[ext] || "application/octet-stream",
    "Content-Length": buf.length,
    "Cache-Control": immutable ? "public, max-age=604800, immutable" : "no-cache",
    "ETag": etag,
  };
  if (req && req.headers && req.headers["if-none-match"] === etag) {
    res.writeHead(304, { "ETag": etag, "Cache-Control": headers["Cache-Control"] });
    return res.end();
  }
  res.writeHead(200, headers);
  res.end(buf);
}

// Served-JS localization: the bundle launches the exercise IDE with a hardcoded
// protocol-relative URL "//ide.icode.org.cn?highLevel=1&mode=..&game=..&channel=..".
// Depending on that host alone is fragile (Chrome "Secure DNS"/DoH ignores the hosts file, so the
// click can reach the real online site). Rewriting the launch URL to the local IDE mirror in
// the served bytes makes the button land locally with no DNS/hosts/DoH dependence. The on-disk
// bundles under app/public stay byte-identical to production; only the response is rewritten, and
// the query (channel/game/mode) is preserved so the IDE selects the right track.
const JS_PATCH_CACHE = new Map();
function serveJsPatched(req, res, filePath) {
  // The launch URL must point at the IDE on the SAME host the student is
  // using. Cookies ignore ports but NOT hosts: a portal reached on
  // 127.0.0.1 that launches the IDE on 192.168.1.2 hands the IDE no session
  // cookie, so the run would be filed under the anonymous bucket instead of
  // the student's account and their progress would "vanish".
  const origin = ideOriginFor(req);
  const cacheKey = filePath + "|" + origin;
  let buf = JS_PATCH_CACHE.get(cacheKey);
  if (!buf) {
    const text = fs.readFileSync(filePath, "utf8");
    const hits = text.split("//ide.icode.org.cn?").length - 1;
    buf = Buffer.from(hits ? text.split("//ide.icode.org.cn?").join(origin + "/?") : text, "utf8");
    JS_PATCH_CACHE.set(cacheKey, buf);
    if (hits) console.log("  [ide-rewrite] " + path.basename(filePath) + ": " + hits + " launch URL(s) -> " + origin + "/");
  }
  res.writeHead(200, { "Content-Type": MIME[".js"], "Content-Length": buf.length, "Cache-Control": "no-cache", "ETag": '"' + buf.length + '-js"' });
  res.end(buf);
}

const INDEX_HTML = fs.readFileSync(path.join(PUBLIC, "index.html"), "utf8");
const PRACTICE_HTML = fs.readFileSync(path.join(PUBLIC, "practice.html"), "utf8");
const SW_JS = fs.readFileSync(path.join(PUBLIC, "sw.js"), "utf8");
// The clean practice portal is a purpose-built page, not the mirrored contest SPA: it only
// exposes training (all groups + all levels + knowledge outline), a phone/password account and
// an auto-assigned 组别. The mirrored SPA stays on disk untouched, reachable at /legacy.
const PORTAL_HTML = fs.readFileSync(path.join(PUBLIC, "portal.html"), "utf8");

// "Enter game" localization. The production bundle can reach the external IDE two ways:
//   (a) a literal "//ide.icode.org.cn?..." in some chunks (rewritten to /ide/ by
//       serveJsPatched below), and
//   (b) a runtime helper _.a("c","ide") that rebuilds the host from window.location.origin by
//       swapping the leading subdomain. In production (origin https://c.icode.org.cn) that yields
//       https://ide.icode.org.cn (online). In the replica (origin http://127.0.0.1:8080) it yields
//       the local origin, so the click lands on "/?&mode=..&game=..&channel=..&language=zh" - local,
//       but the SPA home rather than the practice page.
// So the served index.html gets a tiny bootstrap: any URL carrying the IDE-launch signature
// (mode+game+channel) is sent to the mirrored IDE at /ide/ (preserving the params the IDE reads), and a
// service worker is registered as a safety net for any un-rewritten literal path. The on-disk
// index.html stays byte-identical to production; only the served response is augmented.
function swBootFor(req) {
  const origin = ideOriginFor(req);
  const uid = currentUser(req);
  const user = uid && uid.userId ? "&userId=" + encodeURIComponent(uid.userId) : "";
  return '<script>(function(){try{var q=new URLSearchParams(location.search);' +
    'if(q.has("mode")&&q.has("game")&&q.has("channel")){' +
    'location.replace("' + origin + '/?highLevel=1&mode="+encodeURIComponent(q.get("mode"))+' +
    '"&game="+encodeURIComponent(q.get("game"))+"&channel="+encodeURIComponent(q.get("channel"))+"' + user + '");' +
    'return;}}catch(e){}' +
    'if("serviceWorker" in navigator){navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(function(){});}})();</script>';
}
function withServiceWorker(req, html) {
  const boot = swBootFor(req);
  return html.includes("</head>") ? html.replace("</head>", boot + "</head>") : boot + html;
}

function sendPortal(res) {
  // Unregister any leftover service worker from the mirrored SPA so it can never hijack the portal.
  const html = PORTAL_HTML;
  res.writeHead(200, { "Content-Type": MIME[".html"], "Content-Length": Buffer.byteLength(html), "Cache-Control": "no-cache" });
  res.end(html);
}

function serveIndex(req, res, tweak) {
  let html = withServiceWorker(req, INDEX_HTML);
  if (tweak) html = tweak(html);
  res.writeHead(200, { "Content-Type": MIME[".html"], "Content-Length": Buffer.byteLength(html) });
  res.end(html);
}

// ---------------------------------------------------------------- server

const handleRequest = async (req, res) => {
  let url;
  try { url = new URL(req.url, "http://127.0.0.1"); } catch { res.writeHead(400); return res.end("Bad Request"); }
  // A malformed percent-escape must be a 400, not a 500 with a stack trace:
  // garbage URIs are what a bored student types, and the error log has to
  // stay readable.
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { res.writeHead(400, { "Content-Type": MIME[".json"] }); return res.end(JSON.stringify(fail(400, "bad request"))); }

  // The production bundle hardcodes //ide.icode.org.cn?... for its "enter game" button. When the
  // replica is pointed at that hostname (see enable-ide-local.cmd) the request lands here, so serve
  // the local IDE mirror instead of the unreachable external IDE. Only top-level
  // navigations are diverted: the page's own /practice/* API calls and /data/* reads must keep
  // flowing through the normal handler below, which the Host header no longer changes.
  const host = String(req.headers.host || "").split(":")[0].toLowerCase();
  const isIdeHost = host === CONFIG.ideHost || (CONFIG.ideAliases || []).includes(host);
  const looksLikeAsset = /\.[a-z0-9]{2,5}$/i.test(pathname);
  if (isIdeHost && !/^(foo|event|game|user|rank|mobile|sms|israel|practice|data|checkPointer)\//.test(pathname.replace(/^\/+/, "")) && !looksLikeAsset) {
    if (/^(GameConfig|static|images|res)/i.test(pathname.replace(/^\/+/, "")) || /\.[a-z0-9]{2,5}$/i.test(pathname)) {
      const gc = pathname.match(/^\/GameConfig\/(\d+)\.json$/i);
      if (gc) return ideMirror.serveGameConfig(res, gc[1]);
      return ideMirror.serveIdeStatic(req, res, pathname);
    }
    return ideMirror.serveIdeStatic(req, res, "/index.html");
  }

  // Local practice control (jump to any level / inspect progress), also served on the IDE port.
  if (pathname.startsWith("/_local/")) {
    const ctrlRaw = await readBody(req);
    const ctrlBody = parseBody(ctrlRaw, req.headers["content-type"]);
    const ctrlParams = { ...Object.fromEntries(url.searchParams), ...ctrlBody };
    const ctrl = JSON.stringify(ideMirror.handleLocalControl(req, res, pathname, ctrlParams, { db: DB, currentUser }));
    res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(ctrl) });
    return res.end(ctrl);
  }

  // CORS-free same-origin API
  const isApi = /^(foo|event|game|user|rank|mobile|sms|israel|practice|portal|checkPointer)\//.test(pathname.replace(/^\/+/, ""));
  if (isApi) {
    const raw = await readBody(req);
    const body = parseBody(raw, req.headers["content-type"]);
    const params = { ...Object.fromEntries(url.searchParams), ...body };
    try {
      const ideResult = ideMirror.handleIdeApi(req, res, url.pathname.replace(/^\/+/, ""), params, body, { rawBody: raw,
        db: DB, currentUser,
      });
      if (ideResult) {
        const idePayload = ideResult && Object.prototype.hasOwnProperty.call(ideResult, "raw")
          ? JSON.stringify(ideResult.raw)
          : JSON.stringify(ideResult);
        res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(idePayload) });
        return res.end(idePayload);
      }
      const result = await handleApi(req, res, url, params, body);
      const payload = result && Object.prototype.hasOwnProperty.call(result, "raw")
        ? JSON.stringify(result.raw)
        : JSON.stringify(result);
      res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(payload) });
      return res.end(payload);
    } catch (err) {
      res.writeHead(500, { "Content-Type": MIME[".json"] });
      return res.end(JSON.stringify(fail(500, String(err && err.message || err))));
    }
  }

  // Service worker that keeps the "enter game" navigation local (see sw.js). Served from the
  // origin root so its default scope "/" covers the whole replica; the explicit
  // Service-Worker-Allowed header is belt-and-braces.
  if (pathname === "/sw.js") {
    res.writeHead(200, {
      "Content-Type": MIME[".js"],
      "Content-Length": Buffer.byteLength(SW_JS),
      "Service-Worker-Allowed": "/",
      "Cache-Control": "no-cache",
    });
    return res.end(SW_JS);
  }

  // Real IDE mirror. The production bundle jumps to //ide.icode.org.cn for the actual exercise
  // environment. The mirror itself is served from its own origin (IDE_ORIGIN, see ideServer below)
  // because the IDE's history-mode router only has a "/" route; under an /ide/ prefix it would
  // render nothing. Keep this path as a convenience redirect so old links still work.
  if (pathname === "/ide" || pathname.startsWith("/ide/")) {
    const rest = pathname.slice("/ide".length) || "/";
    res.writeHead(302, { "Location": IDE_ORIGIN + rest + url.search, "Cache-Control": "no-cache" });
    return res.end();
  }

  // The 120-level practice page (served as a real file, not the SPA shell).
  if (pathname === "/practice.html") {
    res.writeHead(200, { "Content-Type": MIME[".html"], "Content-Length": Buffer.byteLength(PRACTICE_HTML) });
    return res.end(PRACTICE_HTML);
  }

  // Local data used by the practice page.
  if (pathname.startsWith("/data/")) {
    const filePath = safeJoin(DATA, pathname.slice("/data/".length));
    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(res, filePath, req);
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not Found");
  }

  // Static assets, exactly as served in production.
  if (pathname.startsWith("/static/") || pathname.startsWith("/statics/") || pathname.startsWith("/contests/")) {
    const filePath = safeJoin(PUBLIC, pathname.replace(/^\/+/, ""));
    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      if (/\.js$/i.test(filePath)) return serveJsPatched(req, res, filePath);
      return sendFile(res, filePath, req);
    }
    return sendFile(res, path.join(PUBLIC, "index.html"));
  }

  // The practice portal is the default page. "/" serves it (with a backward-compatible
  // redirect for the old /?mode=..&game=.. IDE deep-link so any bookmarked launch still works),
  // and the mirrored contest SPA is parked at /legacy for reference - deliberately unlinked.
  if (pathname === "/portal" || pathname === "/portal/") return sendPortal(res);
  if (pathname === "/") {
    const q = url.searchParams;
    if (q.has("mode") && q.has("game") && q.has("channel")) {
      const me = currentUser(req);
      const uid = me && me.userId ? "&userId=" + encodeURIComponent(me.userId) : "";
      res.writeHead(302, { "Location": ideOriginFor(req) + "/?highLevel=1&mode=" + encodeURIComponent(q.get("mode")) + "&game=" + encodeURIComponent(q.get("game")) + "&channel=" + encodeURIComponent(q.get("channel")) + uid, "Cache-Control": "no-cache" });
      return res.end();
    }
    return sendPortal(res);
  }
  if (pathname === "/legacy" || pathname === "/legacy/") return serveIndex(req, res);

  // SPA history fallback (vue-router mode: history).
  return serveIndex(req, res);
};

// A request handler that throws must not take the whole classroom offline.
// The async handler's rejection was previously unhandled, and Node >= 15 exits
// the process on an unhandled rejection - one bad request from any student
// would have taken the portal AND the IDE down for everyone.
// A single broken request must never take the classroom down, and a flood of
// identical broken requests must never fill the disk. The first occurrence of
// an error signature is logged with its stack; repeats are counted and only
// every 50th one is written out.
const ERROR_SIGNATURE_BUDGET = 200; // distinct signatures kept in memory
const errorSignatures = new Map();
function errorSignature(name, err) {
  const code = (err && (err.code || err.name)) || "Error";
  const where = String((err && err.stack) || "").split("\n").slice(1, 3).join("|").replace(/[0-9a-f]{6,}/g, "#");
  return name + "|" + code + "|" + where;
}

function guard(name, handler) {
  return (req, res) => {
    let done = false;
    req.on("error", () => {});
    res.on("error", () => {});
    const fail500 = (err) => {
      if (done) return;
      done = true;
      const sig = errorSignature(name, err);
      const seen = errorSignatures.get(sig);
      if (!seen) {
        if (errorSignatures.size >= ERROR_SIGNATURE_BUDGET) {
          // forget the oldest signature so the table cannot grow without bound
          const oldest = errorSignatures.keys().next().value;
          errorSignatures.delete(oldest);
        }
        errorSignatures.set(sig, { count: 1, last: Date.now() });
        console.error("[" + name + "] " + (req.method || "?") + " " + (req.url || "?") + " -> " + (err && err.stack || err));
      } else {
        seen.count++;
        seen.last = Date.now();
        if (seen.count % 50 === 0) console.error("[" + name + "] " + (req.method || "?") + " " + (req.url || "?") + " -> repeated error x" + seen.count + ": " + (err && err.message || err));
      }
      if (res.headersSent) { try { res.end(); } catch { /* already closed */ } return; }
      try {
        res.writeHead(500, { "Content-Type": MIME[".json"] });
        res.end(JSON.stringify(fail(500, "internal error")));
      } catch { try { res.end(); } catch { /* closed */ } }
    };
    try {
      const out = handler(req, res);
      if (out && typeof out.catch === "function") out.catch(fail500);
    } catch (err) { fail500(err); }
  };
}

const server = http.createServer(guard("portal", handleRequest));

// Real IDE origin. Byte-identical mirror of ide.icode.org.cn served from "/" plus the per-track
// GameConfig payloads the Cocos loader requests relative to the page, and the same API endpoints
// (the IDE derives its API base from location.origin, so same-origin is exactly what production
// does). Served at "/" because the IDE's history-mode router has no route for a nested path.
const ideServer = http.createServer(guard("ide", async (req, res) => {
  let url;
  try { url = new URL(req.url, IDE_ORIGIN); } catch { res.writeHead(400); return res.end("Bad Request"); }
  let pathname;
  try { pathname = decodeURIComponent(url.pathname); }
  catch { res.writeHead(400, { "Content-Type": MIME[".json"] }); return res.end(JSON.stringify(fail(400, "bad request"))); }

  // Local practice control (jump to any level / inspect progress). Not part of the
  // production API surface; it only moves the level pointer the IDE reads.
  if (pathname.startsWith("/_local/")) {
    const ctrlRaw = await readBody(req);
    const ctrlBody = parseBody(ctrlRaw, req.headers["content-type"]);
    const ctrlParams = { ...Object.fromEntries(url.searchParams), ...ctrlBody };
    const body2 = JSON.stringify(ideMirror.handleLocalControl(req, res, pathname, ctrlParams, { db: DB, currentUser }));
    res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(body2) });
    return res.end(body2);
  }

  const apiMatch = /^(foo|event|game|user|rank|mobile|sms|israel|practice|checkPointer)\//.test(pathname.replace(/^\/+/, ""));
  if (apiMatch) {
    const raw = await readBody(req);
    const body = parseBody(raw, req.headers["content-type"]);
    const params = { ...Object.fromEntries(url.searchParams), ...body };
    try {
      const ideResult = ideMirror.handleIdeApi(req, res, pathname.replace(/^\/+/, ""), params, body, { rawBody: raw,
        db: DB, currentUser,
      });
      const payload = ideResult && Object.prototype.hasOwnProperty.call(ideResult, "raw")
        ? JSON.stringify(ideResult.raw)
        : ideResult ? JSON.stringify(ideResult) : null;
      if (payload === null) {
        // Not an IDE endpoint - fall through to the shared platform API (same session/db).
        const result = await handleApi(req, res, url, params, body);
        const body2 = result && Object.prototype.hasOwnProperty.call(result, "raw")
          ? JSON.stringify(result.raw)
          : JSON.stringify(result);
        res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(body2) });
        return res.end(body2);
      }
      res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(payload) });
      return res.end(payload);
    } catch (err) {
      res.writeHead(500, { "Content-Type": MIME[".json"] });
      return res.end(JSON.stringify(fail(500, String(err && err.message || err))));
    }
  }

  // Per-track level payloads (GameConfig/<gameId>.json). The mirrored IDE tree only carries the
  // handful of GameConfig files the capture pulled into mirror/ide, but every catalog track has its
  // real payload under ide-live/gameconfig. Without this route an archived/competition track falls
  // through to serveIdeStatic, which 404s to the SPA shell (200 HTML); the Cocos loader then fails
  // to parse it, raises "Data Get Error" and bounces to //<host>/index (a dead port-less address).
  // Route every track to serveGameConfig so all 2400 levels load their real map/code data.
  const gcMatch = pathname.match(/^\/GameConfig\/(\d+)\.json$/i);
  if (gcMatch) return ideMirror.serveGameConfig(res, gcMatch[1]);

  // Local classroom additions that have to be served from the IDE origin as
  // well (the mirrored tree stays byte-identical to production). The draft
  // bridge is loaded by the IDE shell head before the bundle boots.
  if (/^\/local-[A-Za-z0-9_.-]+\.js$/i.test(pathname)) {
    const filePath = safeJoin(PUBLIC, pathname.replace(/^\/+/, ""));
    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(res, filePath, req);
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not Found");
  }

  // Static assets + GameConfig; unknown in-app routes fall back to the IDE shell (history mode).
  return ideMirror.serveIdeStatic(req, res, pathname);
}));

// A Node server instance can only listen once, so the IDE alias needs its own server on the
// alias port. Requests arriving on the ide host are answered with the practice page by the
// hostname shim inside handleRequest, so this listener only needs the shared handler.
if ((CONFIG.ideAlias || {}).enabled) {
  const aliasPort = Number(CONFIG.ideAlias.port) || 80;
  const alias = http.createServer(guard("alias", handleRequest));
  alias.on("error", (err) => {
    console.log("  IDE alias:  disabled - cannot bind port " + aliasPort + " (" + err.code + ")");
  });
  alias.listen(aliasPort, CONFIG.host, () => {
    console.log("  IDE alias:  http://" + CONFIG.ideHost + ":" + aliasPort + "/ (serves the local IDE mirror)");
  });
}

// If the main port cannot be bound the replica is useless. Exiting lets the
// supervisor restart us cleanly instead of lingering with a half-dead portal.
//
// The port can legitimately be busy for a moment: the supervisor kills the old
// child and immediately starts a new one, and Windows keeps the socket around
// for a short while (TIME_WAIT plus the keep-alive connections of the class).
// Retrying for a while turns that race into a non-event instead of a crash
// loop the teacher would have to notice.
const BIND_RETRY_MS = 1500;
const BIND_RETRY_LIMIT = 40;   // ~60s
let bindAttempts = 0;
server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE" && bindAttempts < BIND_RETRY_LIMIT) {
    bindAttempts++;
    console.log("  port " + CONFIG.port + " is busy, retrying in " + BIND_RETRY_MS + "ms (" + bindAttempts + "/" + BIND_RETRY_LIMIT + ")");
    setTimeout(() => { server.listen(CONFIG.port, CONFIG.host); }, BIND_RETRY_MS);
    return;
  }
  console.error("  FATAL: cannot bind " + CONFIG.host + ":" + CONFIG.port + " (" + (err && err.code) + ")");
  process.exit(1);
});

server.listen(CONFIG.port, CONFIG.host, () => {
  const ev = firstEvent();
  console.log("");
  console.log("  ICode learn_2026 - local replica");
  console.log("  ---------------------------------------------");
  console.log("  Open:      " + CONFIG.openHost + "/" + ev.channel + "/userIndex");
  console.log("  Login:     " + ev.channel + "  (see app/data/seed.json accounts)");
  console.log("  Channel:   " + ev.eventTitle + "  [eventCode " + ev.eventCode + "]");
  console.log("  Listening: " + CONFIG.host + ":" + CONFIG.port + "  (all interfaces; open http://" + PUBLIC_HOST + ":" + CONFIG.port + ")");
  console.log("");
});

// Orphan guard. Under the supervisor the server is a child process; if the
// supervisor is killed (task manager, console closed) the child would keep the
// ports and the next supervisor would fight over them. Detect the lost parent
// and exit so the ports are freed.
const PARENT_PID = process.ppid;
if (PARENT_PID > 1) {
  setInterval(() => {
    if (process.ppid !== PARENT_PID) {
      console.log("  [orphan] supervisor is gone, shutting down to free the ports");
      process.exit(0);
    }
  }, 5000).unref();
}

// Connection hygiene. A half-open socket (student's laptop asleep, wifi drop)
// would otherwise keep a file descriptor and the async handler alive.
// requestTimeout bounds the whole request; headersTimeout bounds the header
// phase; keepAliveTimeout stops idle keep-alive sockets from piling up.
for (const srv of [server, ideServer]) {
  srv.headersTimeout = 20000;
  srv.requestTimeout = 60000;
  srv.keepAliveTimeout = 10000;
  srv.maxRequestsPerSocket = 1000;
}

// Flush state and close cleanly so a restart never loses the last write.
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log("  [" + signal + "] shutting down, flushing state...");
  try { saveRuntime(); } catch (err) { console.error("  flush failed:", err && err.message); }
  try { ideMirror.flushState && ideMirror.flushState(); } catch (err) { /* best effort */ }
  for (const srv of [server, ideServer]) { try { srv.close(); } catch { /* already closed */ } }
  setTimeout(() => process.exit(0), 300).unref();
}
process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGHUP", () => shutdown("SIGHUP"));

if ((CONFIG.ide || {}).enabled !== false) {
  let ideBindAttempts = 0;
  ideServer.on("error", (err) => {
    if (err && err.code === "EADDRINUSE" && ideBindAttempts < BIND_RETRY_LIMIT) {
      ideBindAttempts++;
      console.log("  IDE:        port " + IDE_PORT + " busy, retrying (" + ideBindAttempts + "/" + BIND_RETRY_LIMIT + ")");
      setTimeout(() => { ideServer.listen(IDE_PORT, CONFIG.host); }, BIND_RETRY_MS);
      return;
    }
    console.log("  IDE:        disabled - cannot bind port " + IDE_PORT + " (" + err.code + ")");
  });
  ideServer.listen(IDE_PORT, CONFIG.host, () => {
    console.log("  Real IDE:   " + IDE_ORIGIN + "/  (byte-identical mirror of ide.icode.org.cn, 120 levels/track)");
    console.log("");
  });
}









