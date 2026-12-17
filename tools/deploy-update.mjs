// One-click in-place upgrade of a running classroom deployment.
//
// The teacher's machine has the real students on it, so an upgrade must never
// touch their data. This script guarantees that:
//
//   1. the running service is stopped
//   2. app/data/{runtime,ide-progress,ide-drafts}.json are backed up
//   3. the new code is copied over, with those data files EXCLUDED
//   4. the service is started again on the same ports and host
//   5. the portal answers and the data is still there
//
// Usage:
//   node tools/deploy-update.mjs                      # upgrade this folder in place
//   node tools/deploy-update.mjs --target "D:\icode"  # copy a new package over D:\icode
//   node tools/deploy-update.mjs --source "D:\icode-new" --target "D:\icode"
//   node tools/deploy-update.mjs --no-start           # only copy, do not start
import fs from "node:fs";
import path from "node:path";
import { spawn, execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(new URL("..", import.meta.url));

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const has = (name) => process.argv.includes(name);

const SOURCE = path.resolve(arg("--source", SELF));
const TARGET = path.resolve(arg("--target", SELF));
const START = !has("--no-start");

// The three files that hold the classroom. They are never part of a release
// package (they are gitignored), but they are excluded here as well so that
// even a hand-made zip of a working folder cannot overwrite them.
const DATA_FILES = ["runtime.json", "ide-progress.json", "ide-drafts.json"];

const log = (...a) => console.log(...a);
const step = (n, msg) => log("[" + n + "] " + msg);

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, "utf8")); } catch { return null; }
}

function dataDir(root) { return path.join(root, "app", "data"); }

function snapshot(root) {
  const dir = dataDir(root);
  const rt = readJson(path.join(dir, "runtime.json"));
  const pp = readJson(path.join(dir, "ide-progress.json"));
  const dp = readJson(path.join(dir, "ide-drafts.json"));
  const drafts = dp && dp.drafts ? Object.keys(dp.drafts).length : 0;
  const runs = pp && pp.runs ? Object.keys(pp.runs).length : 0;
  const users = rt && rt.users ? rt.users.length : 0;
  return { users, runs, drafts };
}

function resolvePorts(root) {
  const cfg = readJson(path.join(root, "app", "config.json")) || {};
  let port = Number(cfg.port) || 8080;
  let idePort = Number((cfg.ide || {}).port) || 8081;
  let host = cfg.host || "0.0.0.0";
  const local = path.join(root, "deploy.local.cmd");
  if (fs.existsSync(local)) {
    const text = fs.readFileSync(local, "utf8");
    const grab = (key) => {
      const m = text.match(new RegExp("set\\s+\"?" + key + "=([^\"\\r\\n]+)", "i"));
      return m ? m[1].trim() : null;
    };
    if (grab("ICODE_PORT")) port = Number(grab("ICODE_PORT"));
    if (grab("ICODE_IDE_PORT")) idePort = Number(grab("ICODE_IDE_PORT"));
    if (grab("ICODE_HOST")) host = grab("ICODE_HOST");
  }
  if (process.env.ICODE_PORT) port = Number(process.env.ICODE_PORT);
  if (process.env.ICODE_IDE_PORT) idePort = Number(process.env.ICODE_IDE_PORT);
  if (process.env.ICODE_HOST) host = process.env.ICODE_HOST;
  return { port, idePort, host };
}

function stopService(root) {
  const pidFile = path.join(dataDir(root), "supervisor.pid");
  let stopped = false;
  if (fs.existsSync(pidFile)) {
    const pid = Number(String(fs.readFileSync(pidFile, "utf8")).trim());
    log("      守护进程 pid " + pid + " ...");
    if (pid) {
      try {
        execSync("taskkill /PID " + pid + " /T /F", { stdio: "ignore" });
        stopped = true;
        log("      已停止守护进程 " + pid);
      } catch (err) {
        log("      停止守护进程失败（可能已经退出）: " + (err && err.message));
      }
    }
    try { fs.unlinkSync(pidFile); } catch { /* ignore */ }
  } else {
    log("      没有找到 supervisor.pid");
  }
  const { port, idePort } = resolvePorts(root);
  try {
    const out = execSync('netstat -ano -p tcp | findstr "LISTENING"', { encoding: "utf8" });
    for (const line of out.split(/\r?\n/)) {
      const m = line.match(/^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)/i);
      if (m && (Number(m[1]) === port || Number(m[1]) === idePort)) {
        try {
          execSync("taskkill /PID " + m[2] + " /F", { stdio: "ignore" });
          stopped = true;
          log("      已释放端口 " + m[1] + " (pid " + m[2] + ")");
        } catch (err) { log("      释放端口 " + m[1] + " 失败: " + (err && err.message)); }
      }
    }
  } catch (err) { log("      netstat 不可用: " + (err && err.message)); }
  return stopped;
}

function backupData(root) {
  const dir = dataDir(root);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15);
  const dest = path.join(dir, "backups", stamp);
  fs.mkdirSync(dest, { recursive: true });
  const saved = [];
  for (const name of DATA_FILES) {
    const src = path.join(dir, name);
    if (!fs.existsSync(src)) continue;
    fs.copyFileSync(src, path.join(dest, name));
    saved.push(name);
  }
  return { dest, saved };
}

const SKIP_DIRS = new Set(["evidence", "node_modules", ".git", "backups", ".probe", "_scratch", "scenarios"]);
const SKIP_FILES = new Set([...DATA_FILES, ...DATA_FILES.map((n) => n + ".bak"), "supervisor.pid", "urls.txt"]);

function copyTree(from, to) {
  let files = 0;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      fs.mkdirSync(dst, { recursive: true });
      files += copyTree(src, dst);
    } else if (entry.isFile()) {
      if (SKIP_FILES.has(entry.name)) continue;
      if (entry.name.endsWith(".bak")) continue;
      // In-place upgrade: the new package was already unpacked over the old
      // installation, so source and destination are the very same file.
      // Copying a file onto itself truncates it - skip it instead.
      if (path.resolve(src) === path.resolve(dst)) { files++; continue; }
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
      files++;
    }
  }
  return files;
}

log("=== ICode 本地平台 原地升级 ===");
log("新版本来源  : " + SOURCE);
log("目标安装目录: " + TARGET);
log("");

if (!fs.existsSync(path.join(SOURCE, "app", "supervisor.js"))) {
  console.error("新版本来源里没有 app/supervisor.js，这不是一个 ICode 发布包：" + SOURCE);
  process.exit(1);
}

const before = snapshot(TARGET);
step(1, "升级前数据：账号 " + before.users + " 个，关卡进度 " + before.runs + " 条，代码草稿 " + before.drafts + " 份");

const inPlace = path.resolve(SOURCE) === path.resolve(TARGET);
if (inPlace) {
  log("");
  log("      （新版本已经解压覆盖在同一个目录里，本次只做停服 / 备份 / 重启 / 校验）");
}

step(2, "停止服务 ...");
const wasRunning = stopService(TARGET);
log("      " + (wasRunning ? "服务已停止" : "服务本来就没在运行"));

step(3, "备份学生数据 ...");
const bak = backupData(TARGET);
log("      已备份 " + bak.saved.length + " 个文件 -> " + bak.dest);

step(4, "复制新代码（跳过 app/data 里的学生数据）...");
const copied = copyTree(SOURCE, TARGET);
log(inPlace ? "      已是同一目录，文件已就位，跳过复制（涉及 " + copied + " 个文件）"
             : "      覆盖了 " + copied + " 个文件");

step(5, "校验数据还在 ...");
const after = snapshot(TARGET);
log("      账号 " + after.users + " 个，关卡进度 " + after.runs + " 条，代码草稿 " + after.drafts + " 份");
if (after.users < before.users || after.drafts < before.drafts) {
  console.error("数据对不上！请立刻用备份恢复：" + bak.dest);
  process.exit(1);
}
log("      数据完好");

if (!START) {
  log("");
  log("升级完成（未启动服务）。双击 start.cmd 或 启动.cmd 启动。");
  process.exit(0);
}

const ports = resolvePorts(TARGET);
step(6, "启动服务 (" + ports.host + ":" + ports.port + " / IDE " + ports.idePort + ") ...");
// Absolute path on purpose: the supervisor decides whether a process holding
// the port belongs to this deployment by the absolute script path in its
// command line. A relative path would make it refuse to reclaim its own
// orphaned child after a crash.
const child = spawn(process.execPath, [path.join(TARGET, "app", "supervisor.js")], {
  cwd: TARGET, detached: true, stdio: "ignore",
  env: { ...process.env, ICODE_PORT: String(ports.port), ICODE_IDE_PORT: String(ports.idePort), ICODE_HOST: ports.host },
});
child.unref();

const base = "http://127.0.0.1:" + ports.port;
let up = false;
for (let i = 0; i < 60; i++) {
  await new Promise((r) => setTimeout(r, 1000));
  try { const res = await fetch(base + "/portal"); if (res.status === 200) { up = true; break; } } catch { /* not yet */ }
}
if (!up) {
  console.error("服务没有起来，请查看 " + path.join(TARGET, "evidence", "supervisor.log"));
  process.exit(1);
}

step(7, "服务已恢复，门户可访问：" + base + "/portal");
log("");
log("数据备份在: " + bak.dest);
log("日志在    : " + path.join(TARGET, "evidence", "server.log"));
log("");
log("升级完成。");
