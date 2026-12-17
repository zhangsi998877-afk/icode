// Concurrency / stability load test for the local replica.
//
//   node tools/verify-load.mjs            (default 24 virtual students)
//   STUDENTS=60 node tools/verify-load.mjs
//
// Each virtual student does what a real one does on the LAN:
//   register -> load the portal -> load the IDE shell -> load the track config
//   -> pull the level's game assets -> save progress -> save the editor draft.
// While that runs, a poison-pill request that makes the handler throw is fired
// repeatedly, to prove one bad request cannot take the classroom down.
import { writeFileSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";

const BASE = process.env.BASE || "http://127.0.0.1:8080";
const IDE = process.env.IDE || "http://127.0.0.1:8081";
const STUDENTS = Number(process.env.STUDENTS || 24);
const SECONDS = Number(process.env.SECONDS || 20);
const GAME = "26117712";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const ASSET_LIST = [];
const stats = { requests: 0, errors: 0, statuses: {}, latencies: [], bytes: 0 };
const poisonStats = { requests: 0, statuses: {} };
function note(status, ms, bytes, isPoison) {
  if (isPoison) { poisonStats.requests++; poisonStats.statuses[status] = (poisonStats.statuses[status] || 0) + 1; return; }
  stats.requests++;
  stats.statuses[status] = (stats.statuses[status] || 0) + 1;
  stats.latencies.push(ms);
  stats.bytes += bytes || 0;
}
const failures = [];
async function get(url, opts = {}) {
  const t0 = Date.now();
  const isPoison = !!opts.__poison;
  try {
    const r = await fetch(url, { redirect: "manual", ...opts });
    const buf = await r.arrayBuffer();
    note(r.status, Date.now() - t0, buf.byteLength, isPoison);
    if (!isPoison && r.status !== 200 && r.status !== 304) failures.push({ url, status: r.status });
    return { status: r.status, body: buf, headers: r.headers };
  } catch (e) {
    if (!isPoison) stats.errors++;
    note("ERR", Date.now() - t0, 0, isPoison);
    return { status: 0, error: e.message };
  }
}

// ---------------------------------------------------------------- game assets
// A real level load pulls the map, the robot, the energy crystals, the spine
// animations and the music. The URLs are taken from the captured asset-url map
// (ide-live/asset-url-map.json) so the test exercises the bytes a real student
// downloads, not invented paths.
const ASSET_MAP = JSON.parse(readFileSync("ide-live/asset-url-map.json", "utf8"));
const BY_PATH = new Map(ASSET_MAP.map((r) => [r.path, r]));
const LEVEL_CFG = JSON.parse(readFileSync(`ide-live/gameconfig/${GAME}.json`, "utf8"));
const LEVELS = LEVEL_CFG.Mars_MarsSheetData;

function urlFor(p) {
  const row = BY_PATH.get(p) || BY_PATH.get(p + ".jpg") || BY_PATH.get(p + ".mp3") || BY_PATH.get(p + ".png");
  return row ? row.url : null;
}

// One real background, one real music track and one real atlas per level we touch.
function assetsForLevel(levelId) {
  const lv = LEVELS[String(levelId)] || LEVELS[Object.keys(LEVELS)[0]];
  const out = [];
  const bg = urlFor("bg/" + lv.bgImg);
  if (bg) out.push(bg);
  const music = urlFor("musics/" + String(lv.musicFile).replace(/\.(mp3|mp4)$/, ""));
  if (music) out.push(music);
  for (const p of ["ui/barAtlas.png", "ui/uiAtlas.png", "ui/icons/uiIconsAtlas.png", "map/mapAtlas.plist"]) {
    const u = urlFor(p);
    if (u) out.push(u);
  }
  return out;
}

// A probe must not pollute the student request statistics: it is setup, not load.
async function probe(url) {
  try {
    const r = await fetch(url, { redirect: "manual" });
    const buf = await r.arrayBuffer();
    return { status: r.status, bytes: buf.byteLength };
  } catch (e) {
    return { status: 0, bytes: 0, error: e.message };
  }
}

async function assetSet() {
  const out = [];
  const seen = new Set();
  const base = [
    "/static/game/src/project.js",
    "/static/game/cocos2d-js-min.js",
    "/static/game/mars_brython.js",
    "/GameConfig/" + GAME + ".json",
    "/",
  ];
  for (const levelId of [1, 3, 12, 28, 57]) out.push(...assetsForLevel(levelId));
  for (const a of base) out.push(a);
  for (const a of out) {
    if (seen.has(a)) continue;
    seen.add(a);
    const r = await probe(IDE + a);
    if (r.status !== 200) {
      console.log("  ! asset not served locally:", a, r.status);
      continue;
    }
    ASSET_LIST.push(a);
  }
  return ASSET_LIST;
}

// ---------------------------------------------------------------- one student
async function student(id, assets, deadline) {
  const phone = "138" + String(Date.now()).slice(-8) + String(id).padStart(2, "0");
  let userId = null;
  const t0 = Date.now();
  const reg = await get(BASE + "/portal/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ phone, password: "load1234", name: "压测" + id, grade: 9, language: "python" }),
  });
  if (reg.status !== 200) return { id, ok: false, stage: "register", status: reg.status };
  let sid = "";
  for (const c of (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [])) {
    const m = c.match(/icode_local_sid=([^;]+)/);
    if (m) sid = m[1];
  }
  try { userId = JSON.parse(new TextDecoder().decode(reg.body)).data.userId; } catch { /* ignore */ }

  const cookie = sid ? { cookie: "icode_local_sid=" + sid } : {};
  while (Date.now() < deadline) {
    await get(BASE + "/learn_2026/userIndex", { headers: cookie });
    await get(IDE + "/?highLevel=1&mode=1&game=" + GAME + "&channel=learn_2026", { headers: cookie });
    for (const a of assets) await get(IDE + a, { headers: cookie });
    // save the level result (progress)
    await get(IDE + "/_local/level?gameId=" + GAME + "&level=" + (1 + (id % 40)) + (userId ? "&userId=" + userId : ""), { headers: cookie });
    // save the editor draft
    await get(IDE + "/_local/codeDraftSave?gameId=" + GAME + "&levelId=" + (1 + (id % 40)) + "&mode=1&code=Dev.step(3)%0ADev.step(-7)" + (userId ? "&userId=" + userId : ""), { headers: cookie });
  }
  return { id, ok: true, userId, ms: Date.now() - t0 };
}

// ---------------------------------------------------------------- poison pill
// A request the server cannot answer: it must produce a 500 (or a clean
// rejection) and the server must stay up.
async function poison(deadline) {
  let n = 0;
  while (Date.now() < deadline) {
    const r = await get(BASE + "/_local/nonexistent-action?x=" + Date.now(), { __poison: true });
    const r2 = await get(IDE + "/_local/" + "%".repeat(200) + "?y=1", { __poison: true });
    const r3 = await get(BASE + "/GameConfig/does-not-exist.json", { __poison: true });
    n += 3;
    void r; void r2; void r3;
    await new Promise((r4) => setTimeout(r4, 400));
  }
  return n;
}

// ---------------------------------------------------------------- main
log("loading real game assets ...");
const assets = await assetSet();
log("assets in use:", assets.length, assets.join(" "));

const deadline = Date.now() + SECONDS * 1000;
log("starting " + STUDENTS + " virtual students for " + SECONDS + "s ...");
const poisonP = poison(deadline);
const workers = [];
for (let i = 0; i < STUDENTS; i++) workers.push(student(i, assets, deadline));
const results = await Promise.all(workers);
await poisonP;

const lat = stats.latencies.slice().sort((a, b) => a - b);
const pct = (p) => (lat.length ? lat[Math.min(lat.length - 1, Math.floor(lat.length * p))] : 0);
const nonOk = Object.entries(stats.statuses).filter(([k]) => !["200", "304"].includes(String(k)));
const failedStudents = results.filter((r) => !r.ok);

function serverRssMb() {
  try {
    const out = execSync('netstat -ano -p tcp | findstr "LISTENING"', { encoding: "utf8" });
    const pids = new Set();
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/^\s*TCP\s+\S+:(8080|8081)\s+\S+\s+LISTENING\s+(\d+)/i);
      if (m) pids.add(m[2]);
    }
    let total = 0;
    for (const pid of pids) {
      const o = execSync(`tasklist /FI "PID eq ${pid}" /FO CSV /NH`, { encoding: "utf8" });
      const m = o.match(/([\d,]+)\s*K/i);
      if (m) total += Number(String(m[1]).replace(/,/g, ""));
    }
    return { pids: [...pids], rssMb: Math.round(total / 1024) };
  } catch { return { pids: [], rssMb: -1 }; }
}

const rss = serverRssMb();
const alive = await get(BASE + "/");
const aliveIde = await get(IDE + "/");

const report = {
  students: STUDENTS, seconds: SECONDS, assets: assets.length,
  requests: stats.requests, transportErrors: stats.errors,
  poisonRequests: poisonStats.requests, poisonStatuses: poisonStats.statuses,
  statusCounts: stats.statuses, nonOkStatuses: nonOk,
  latencyMs: { p50: pct(0.5), p90: pct(0.9), p95: pct(0.95), p99: pct(0.99), max: lat[lat.length - 1] },
  throughputRps: Math.round(stats.requests / SECONDS),
  transferredMB: Math.round(stats.bytes / 1048576),
  studentFailures: failedStudents.length, server: rss,
  nonOkSamples: failures.slice(0, 20),
  serverAliveAfterLoad: alive.status === 200 && aliveIde.status === 200,
};
report.pass = report.transportErrors === 0 && failures.length === 0 && report.serverAliveAfterLoad
  && report.nonOkStatuses.length === 0;

writeFileSync("evidence/81-integrity/load-test.json", JSON.stringify(report, null, 1));
console.log("\n================ LOAD TEST ================");
console.log(" students            :", report.students, "| assets/level:", report.assets);
console.log(" requests            :", report.requests, "| rps:", report.throughputRps, "| transferred:", report.transferredMB + " MB");
console.log(" transport errors    :", report.transportErrors);
console.log(" non-2xx statuses    :", JSON.stringify(report.nonOkStatuses));
console.log(" poison (intentional):", report.poisonRequests, JSON.stringify(report.poisonStatuses));
console.log(" student failures    :", report.studentFailures);
console.log(" latency p50/p90/p95 :", report.latencyMs.p50 + "/" + report.latencyMs.p90 + "/" + report.latencyMs.p95 + " ms  (max " + report.latencyMs.max + ")");
console.log(" server RSS          :", report.server.rssMb + " MB", "| pids", JSON.stringify(report.server.pids));
console.log(" server alive after  :", report.serverAliveAfterLoad);
console.log("### LOAD TEST:", report.pass ? "PASS" : "FAIL");
process.exit(report.pass ? 0 : 1);





