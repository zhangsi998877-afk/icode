"use strict";
/**
 * Supervisor / watchdog for the local replica.
 *
 *   node app/supervisor.js
 *
 * What it guarantees
 * ------------------
 *  - The server process is restarted automatically if it dies (crash, OOM,
 *    accidental kill, or a port that stopped answering).
 *  - A restart storm is damped by exponential backoff, and a crash-loop is
 *    reported instead of silently burning CPU.
 *  - The LAN URLs students should use are printed on start and re-printed
 *    after every restart.
 *
 *  - Only one supervisor may run at a time (PID file), so double-clicking the
 *    launcher twice cannot fight over the ports.
 *
 * Ctrl+C stops the child cleanly (the child flushes its state on SIGTERM).
 */
const { spawn } = require("node:child_process");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const ROOT = __dirname;
const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
// Deployment overrides, same contract as app/start.js and app/ide.js: the environment wins
// over config.json so a new machine can move the portal/IDE without editing tracked files.
require("./deploy-config").applyToConfig(CONFIG, process.env);
const PORT = Number(CONFIG.port) || 8080;
const IDE_PORT = Number((CONFIG.ide || {}).port) || 8081;
const HOST = CONFIG.host || "0.0.0.0";
const CHILD = path.join(ROOT, "start.js");
const LOG_DIR = path.join(ROOT, "..", "evidence");
const LOG = path.join(LOG_DIR, "server.log");
const ERR = path.join(LOG_DIR, "server.err");
const PIDFILE = path.join(ROOT, "data", "supervisor.pid");
// The code fingerprint of the running service (see app/build-fingerprint.js).
const BUILD_FILE = path.join(ROOT, "data", "supervisor.build");
// The watchdog used to report only to stdout, which disappears as soon as the
// launcher window is closed. A classroom that "somehow went down" needs an
// answer afterwards, so every lifecycle decision is also appended here.
const SUP_LOG = path.join(LOG_DIR, "supervisor.log");
// evidence/ is gitignored, so a freshly unpacked copy has no such directory.
// Without it every log write failed silently and the teacher was left with a
// black window and no diagnostics after a crash.
try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch { /* diagnostics only */ }
function note(msg) {
  const line = "[" + new Date().toISOString() + "] " + msg;
  console.log(line);
  try { fs.appendFileSync(SUP_LOG, line + "\n"); } catch { /* diagnostics only */ }
}
const URLS_FILE = path.join(ROOT, "data", "urls.txt");

const RESTART_DELAY_MIN = 1000;
const RESTART_DELAY_MAX = 10000;
const HEALTH_INTERVAL = 5000;
const HEALTH_FAIL_LIMIT = 4;      // consecutive failed probes before a restart
const MEMORY_LIMIT_MB = 1024;     // restart the child if its RSS grows past this
const HEALTHY_RESET_MS = 120000; // a child healthy for this long resets the backoff

let child = null;
let stopping = false;
let restarts = 0;
let backoff = RESTART_DELAY_MIN;
let healthFails = 0;
let startedAt = Date.now();
let childStartedAt = Date.now();


// ---------------------------------------------------------------- PID file
function pidAlive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}
function readPidFile() {
  try { return Number(String(fs.readFileSync(PIDFILE, "utf8")).trim()) || 0; } catch { return 0; }
}
if (fs.existsSync(PIDFILE)) {
  const old = readPidFile();
  if (old && old !== process.pid && pidAlive(old)) {
    console.error("A supervisor is already running (pid " + old + "). Stop it first.");
    process.exit(1);
  }
}
fs.mkdirSync(path.dirname(PIDFILE), { recursive: true });
// Record which code this service was started from. The launcher compares it
// with the files on disk and restarts the service after an in-place upgrade,
// so an unzipped new release can never be shadowed by the old process.
try {
  const { fingerprint } = require("./build-fingerprint");
  fs.writeFileSync(BUILD_FILE, fingerprint(path.resolve(ROOT, "..")) + "\n", "utf8");
} catch (err) {
  console.error("warning: could not write the build fingerprint: " + err.message);
}
fs.writeFileSync(PIDFILE, String(process.pid));

// Only the supervisor that owns the PID file may remove it. Otherwise a
// supervisor that is shutting down would delete the PID file of the NEXT one
// that has already started, and the service would become unstoppable.
function releasePidFile() {
  try { if (readPidFile() === process.pid) fs.unlinkSync(PIDFILE); } catch { /* already gone */ }
}

function lanAddress() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return "127.0.0.1";
}

// ---------------------------------------------------------------- child
// A previous supervisor (or a manual run) may still hold the ports. Kill any
// stale listener first, otherwise the new child hits EADDRINUSE and the
// watchdog would spin on a crash loop.
function listenersOn(ports) {
  const pids = new Set();
  try {
    const { execSync } = require("node:child_process");
    const out = execSync('netstat -ano -p tcp | findstr "LISTENING"', { encoding: "utf8", windowsHide: true });
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)/i);
      if (m && ports.includes(Number(m[1]))) pids.add(m[2]);
    }
  } catch { /* netstat unavailable (non-Windows) - ignore */ }
  return pids;
}

// This deployment's root (the directory that holds app/), compared
// case-insensitively (Windows paths are). ROOT is app/ itself, so the
// deployment root is its parent.
const MY_ROOT = path.resolve(path.dirname(ROOT)).toLowerCase();

// The command line of a Windows process, or "" when it cannot be read.
function processCommandLine(pid) {
  try {
    const ps = "Get-CimInstance -ClassName Win32_Process -Filter 'ProcessId=" + pid +
      "' | ForEach-Object { $_.CommandLine }";
    const out = require("node:child_process").execSync(
      'powershell -NoProfile -NonInteractive -Command "' + ps + '"',
      { encoding: "utf8", timeout: 15000, stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    return String(out || "").trim();
  } catch { return ""; }
}

// The deployment a process belongs to, read from the absolute script path in
// its command line ("C:\\icode\\app\\start.js" -> "C:\\icode").
// Returns null when the command line does not name an absolute script path,
// i.e. the process cannot be attributed to any deployment at all.
function deploymentRootOf(cmdline) {
  if (!cmdline) return null;
  const m = cmdline.match(/([A-Za-z]:[\\/][^"]*?app[\\/](?:supervisor|start)\.js)/i);
  if (!m) return null;
  return path.dirname(path.dirname(m[1]));
}

function killStaleListeners() {
  const ports = [PORT, IDE_PORT];
  const pids = listenersOn(ports);
  for (const pid of pids) {
    if (Number(pid) === child && child.pid) continue;
    const owner = deploymentRootOf(processCommandLine(pid));
    if (!owner || path.resolve(owner).toLowerCase() !== MY_ROOT) {
      // The port belongs to something we cannot prove is ours: another
      // deployment (for example a classroom machine that already runs the
      // previous version) or an unrelated program. Killing it would replace a
      // live service - and with it the students' roster and progress - with a
      // fresh empty instance, so refuse instead of taking the port by force.
      const where = owner ? owner : "unknown program";
      console.error("端口 " + PORT + "/" + IDE_PORT + " 已被另一个进程占用 (pid " + pid + ", " + where + ")");
      console.error("为避免顶掉正在使用的服务，本实例拒绝启动。");
      console.error("请先停止那个服务（双击它所在目录的 stop.cmd），再重新启动。");
      note("refusing to start: port " + PORT + "/" + IDE_PORT + " held by foreign pid " + pid + " (" + where + ")");
      process.exit(1);
    }
    try {
      // NOTE: taskkill needs a space before each switch. "taskkill /PID 123/F" is
      // rejected by Windows, so the release silently never happened.
      require("node:child_process").execSync('taskkill /PID ' + pid + ' /F', { stdio: "ignore", windowsHide: true });
      console.log("  released port held by pid " + pid);
    } catch { /* already gone */ }
  }
}

// The OS keeps a killed listener in TIME_WAIT for a moment. Spawning the child
// before the port is really free makes it die with EADDRINUSE, which looks like
// a crash loop. Wait for the ports instead.
function waitForPortsFree(timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (listenersOn([PORT, IDE_PORT]).size === 0) return true;
    try { require("node:child_process").execSync("ping -n 2 127.0.0.1 >nul", { stdio: "ignore", windowsHide: true }); }
    catch { /* ignore */ }
  }
  return false;
}

// A classroom can run for days. The server logs are appended forever, so they
// are rotated before every start: the previous file is kept as .1 and the
// current one is truncated. Nothing that matters is lost (the log is a
// diagnostic, the students' progress lives in app/data, not in the log).
const LOG_MAX_BYTES = 8 * 1024 * 1024;
function rotateLog(file) {
  try {
    if (!fs.existsSync(file)) return;
    if (fs.statSync(file).size < LOG_MAX_BYTES) return;
    fs.renameSync(file, file + ".1");
  } catch { /* cannot rotate (file locked) - keep appending */ }
}

function startChild() {
  killStaleListeners();
  if (!waitForPortsFree(15000)) console.log("  warning: ports " + PORT + "/" + IDE_PORT + " are still busy, starting anyway");
  rotateLog(LOG);
  rotateLog(ERR);
  // A locked log file (someone has server.log open in an editor, or a launcher
  // redirected its own output into it) must never take the watchdog down with it:
  // that is how the service silently disappeared once. Fall back to 'ignore'.
  const openLog = (file) => { try { return fs.openSync(file, "a"); } catch { return "ignore"; } };
  const out = openLog(LOG);
  const err = openLog(ERR);
  markErr();
  // windowsHide:true maps to CREATE_NO_WINDOW. The watchdog itself runs without a
  // visible console (start.cmd launches it with -WindowStyle Hidden), so a child
  // spawned WITHOUT that flag is given a brand-new console of its own: every
  // crash restart, health-check restart or memory restart popped up a black cmd
  // window on the teacher's screen. The child's stdio is redirected to
  // evidence\server.log / server.err, so it never needed a console.
  child = spawn(process.execPath, [CHILD], { stdio: ["ignore", out, err], windowsHide: true });
  child.on("exit", (code, signal) => {
    if (stopping) return;
    restarts++;
    note("server exited (code=" + code + " signal=" + signal + ") -> restarting in " + backoff + "ms (restart #" + restarts + ")");
    if (code) printErrorTail();
    setTimeout(() => { if (!stopping) startChild(); }, backoff);
    backoff = Math.min(backoff * 2, RESTART_DELAY_MAX);
    healthFails = 0;
  });
  child.on("error", (e) => console.error("child spawn error:", e.message));
  childStartedAt = Date.now();
  note("server started (pid " + child.pid + ")");
}

// When the child dies, the reason is in the error log. Only the part the dying
// child appended is shown - the old tail would be from a previous life and
// would send the reader looking for the wrong problem.
let errMark = 0;
function markErr() {
  try { errMark = fs.statSync(ERR).size; } catch { errMark = 0; }
}
function printErrorTail(lines) {
  try {
    const n = lines || 8;
    const size = fs.statSync(ERR).size;
    if (size <= errMark) return;
    const fd = fs.openSync(ERR, "r");
    const buf = Buffer.alloc(size - errMark);
    fs.readSync(fd, buf, 0, buf.length, errMark);
    fs.closeSync(fd);
    const raw = buf.toString("utf8").split(/\r?\n/).filter(Boolean);
    if (!raw.length) return;
    console.log("  --- server.err (this run, last " + Math.min(n, raw.length) + " lines) ---");
    for (const l of raw.slice(-n)) console.log("  | " + l);
    console.log("  -----------------------------------------------");
  } catch { /* no log yet */ }
}

function stopChild() {
  if (!child) return;
  try { child.kill("SIGTERM"); } catch { /* already gone */ }
  setTimeout(() => { try { child.kill("SIGKILL"); } catch { /* gone */ } }, 4000).unref();
  child = null;
}

// ---------------------------------------------------------------- health
function probe(port) {
  return new Promise((resolve) => {
    const req = http.get({ host: "127.0.0.1", port, path: "/", timeout: 4000 }, (res) => {
      res.resume();
      resolve(res.statusCode > 0 && res.statusCode < 500);
    });
    req.on("error", () => resolve(false));
    req.on("timeout", () => { req.destroy(); resolve(false); });
  });
}

// RSS of the child process, in MB. A runaway allocation must not take the
// classroom down with it, so the watchdog restarts the child before the
// Windows commit limit hits and the whole machine starts swapping.
function childRssMb(pid) {
  try {
    const out = require("node:child_process").execSync(
      'tasklist /FI "PID eq ' + pid + '" /FO CSV /NH', { encoding: "utf8", windowsHide: true }
    );
    const m = out.match(/([\d,]+)\s*K/i);
    return m ? Math.round(Number(String(m[1]).replace(/,/g, "")) / 1024) : 0;
  } catch { return 0; }
}

async function healthCheck() {
  if (!child || stopping) return;
  const [p1, p2] = await Promise.all([probe(PORT), probe(IDE_PORT)]);
  const ok = p1 && p2;
  if (!ok) {
    healthFails++;
    if (healthFails >= HEALTH_FAIL_LIMIT) {
      note("health check failed " + healthFails + "x (portal=" + p1 + " ide=" + p2 + ") -> restarting the server");
      healthFails = 0;
      stopChild();
      setTimeout(() => { if (!stopping) startChild(); }, 1000);
    }
  } else {
    if (healthFails > 0) note("health check recovered");
    healthFails = 0;
    // A server that stayed healthy for a while gets its restart delay back to
    // the minimum, so the next crash is recovered from in 1s, not 10s.
    if (Date.now() - childStartedAt > HEALTHY_RESET_MS) backoff = RESTART_DELAY_MIN;
  }
  // memory watchdog
  if (child && child.pid) {
    const rss = childRssMb(child.pid);
    if (rss > MEMORY_LIMIT_MB) {
      note("child RSS " + rss + " MB > limit " + MEMORY_LIMIT_MB + " MB -> restarting the server");
      stopChild();
      setTimeout(() => { if (!stopping) startChild(); }, 1000);
    }
  }
}

function printBanner() {
  try { printBannerInner(); } catch (err) { console.error("banner failed:", err && err.message); }
}

function printBannerInner() {
  const ip = lanAddress();
  // seed.json stores events as an object keyed by channel; never let a bad
  // shape take the watchdog down.
  let ev = { channel: "learn_2026" };
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "seed.json"), "utf8")).events;
    const first = Array.isArray(raw) ? raw[0] : Object.values(raw || {})[0];
    if (first && first.channel) ev = first;
  } catch { /* keep the default */ }
  const lines = [
    "   本机访问   :  http://127.0.0.1:" + PORT + "/portal",
    "   局域网访问 :  http://" + ip + ":" + PORT + "/portal",
    "   练习 IDE   :  http://" + ip + ":" + IDE_PORT + "/?highLevel=1&mode=1&game=26117712&channel=" + ev.channel,
    "   监听地址   :  " + HOST + ":" + PORT + " / " + HOST + ":" + IDE_PORT,
    "   守护进程   :  崩溃自动重启 | 端口探活 | 单实例 (pid " + process.pid + ")",
    "   停止服务   :  在本窗口按 Ctrl+C",
  ];
  console.log("");
  console.log("  ============================================================");
  console.log("   ICode 赛事训练平台 - 本地局域网服务器");
  console.log("  ============================================================");
  for (const l of lines) console.log(l);
  console.log("  ============================================================");
  console.log("");
  // The launcher prints the same addresses when the service is already up.
  try {
    fs.writeFileSync(URLS_FILE, [
      "ICode 赛事训练平台 - 本地局域网服务器",
      "本机访问   :  http://127.0.0.1:" + PORT + "/portal",
      "局域网访问 :  http://" + ip + ":" + PORT + "/portal",
      "练习 IDE   :  http://" + ip + ":" + IDE_PORT + "/?highLevel=1&mode=1&game=26117712&channel=" + ev.channel,
      "（把这个「局域网访问」地址发给学生即可）",
      "",
    ].join("\r\n"), "utf8");
  } catch { /* the banner is the important part */ }
}

// ---------------------------------------------------------------- lifecycle
startChild();
setTimeout(printBanner, 1200);
note("supervisor starting (pid " + process.pid + ", portal " + PORT + ", ide " + IDE_PORT + ")");
const healthTimer = setInterval(healthCheck, HEALTH_INTERVAL);

function cleanup() {
  if (stopping) return;
  stopping = true;
  clearInterval(healthTimer);
  stopChild();
  releasePidFile();
  note("supervisor stopped");
  setTimeout(() => process.exit(0), 200).unref();
}
process.on("SIGINT", cleanup);
process.on("SIGTERM", cleanup);
process.on("exit", releasePidFile);











