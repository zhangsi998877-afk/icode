// Read-only report of the classroom data.
//
// The teacher wants to know one thing after an upgrade: is every student's
// account, progress, star count and - the one that bit us - the PROGRAM they
// wrote in the editor still on disk?
//
// This script only READS the three JSON files. It never writes, never
// restarts the service and never touches the browser, so it is safe to run
// on a live classroom machine while students are working.
//
//   node tools/check-student-data.mjs
//   node tools/check-student-data.mjs --root "D:\icode"
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const SELF = fileURLToPath(new URL("..", import.meta.url));

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

const ROOT = path.resolve(arg("--root", SELF));
const DATA = path.join(ROOT, "app", "data");
const FILES = ["runtime.json", "ide-progress.json", "ide-drafts.json"];

const log = (...a) => console.log(...a);
const pad = (s, n) => String(s == null ? "" : s) + " ".repeat(Math.max(0, n - String(s == null ? "" : s).length));

function readJson(name) {
  const p = path.join(DATA, name);
  if (!fs.existsSync(p)) return { present: false, data: null, p };
  try {
    const text = fs.readFileSync(p, "utf8");
    return { present: true, data: JSON.parse(text), p, sha: crypto.createHash("sha256").update(text).digest("hex"), bytes: Buffer.byteLength(text) };
  } catch (err) {
    return { present: true, data: null, p, error: err && err.message };
  }
}

log("=== ICode 本地平台 学生数据体检（只读，不改任何数据） ===");
log("安装目录: " + ROOT);
log("");

log("--- 数据文件 ---");
const rt = readJson("runtime.json");
const pp = readJson("ide-progress.json");
const dp = readJson("ide-drafts.json");
for (const r of [rt, pp, dp]) {
  const name = path.basename(r.p);
  if (!r.present) { log("  " + pad(name, 22) + "不存在（首次启动会自动从 seed.json 生成）"); continue; }
  if (r.error) { log("  " + pad(name, 22) + "!! 解析失败: " + r.error); continue; }
  log("  " + pad(name, 22) + r.bytes + " bytes  sha256 " + r.sha.slice(0, 16) + "…");
}
log("");

const runtime = rt.data || {};
const users = Array.isArray(runtime.users) ? runtime.users : [];
const sessions = runtime.sessions || {};
const eventUsers = Array.isArray(runtime.eventUsers) ? runtime.eventUsers : [];

// Which game (track) each account is enrolled in, and where it is.
const trackOf = new Map();
for (const eu of eventUsers) if (eu && eu.userId != null && eu.gameId != null) trackOf.set(String(eu.userId), eu.gameId);

// Progress: ide-progress.json runs[] is keyed "<gameId>::<userId>".
const runs = (pp.data && pp.data.runs) || {};
const runOf = new Map();
for (const [k, v] of Object.entries(runs)) runOf.set(String(v && v.userId != null ? v.userId : k.split("::")[1]), v);

// Drafts: ide-drafts.json drafts[] is keyed "<gameId>::<mode>::<levelId>::<userKey>".
const drafts = (dp.data && dp.data.drafts) || {};
const draftsOf = new Map();
for (const [k, v] of Object.entries(drafts)) {
  const parts = String(k).split("::");
  const userKey = parts[parts.length - 1];
  const levelId = parts[parts.length - 2];
  const gameId = parts[0];
  if (!draftsOf.has(userKey)) draftsOf.set(userKey, []);
  draftsOf.get(userKey).push({ gameId, levelId, code: v && typeof v.code === "string" ? v.code : "", updatedAt: v && v.updatedAt });
}

const sessionUsers = new Set(Object.values(sessions).map((s) => s && s.userId).filter((x) => x != null));

log("--- 账号总览 ---");
log("  注册账号 " + users.length + " 个 ｜ 登录会话 " + Object.keys(sessions).length + " 个 ｜ 参赛组别记录 " + eventUsers.length + " 条");
log("");

const head = "  " + pad("手机号", 14) + pad("姓名", 12) + pad("userId", 9) + pad("组别", 10) + pad("当前关卡", 10) + pad("星星", 6) + pad("已过关", 8) + pad("代码草稿", 10);
log(head);
log("  " + "-".repeat(head.length - 2));

let totalDrafts = 0;
let accountsWithCode = 0;
const emptyCode = [];

for (const u of users) {
  const uid = String(u.userId);
  const mobile = u.mobile || u.account || u.email || "-";
  const name = u.firstName || u.name || "-";
  const game = trackOf.get(uid) || "-";
  const run = runOf.get(uid);
  const level = run && run.levelId != null ? String(run.levelId) : "-";
  const star = run && run.star != null ? String(run.star) : "-";
  const history = run && run.history ? Object.keys(run.history).length : 0;
  const list = draftsOf.get(uid) || [];
  const withCode = list.filter((d) => d.code && d.code.trim().length);
  totalDrafts += list.length;
  if (withCode.length) accountsWithCode++;
  else if (list.length === 0 && sessionUsers.has(u.userId)) emptyCode.push(mobile);

  log("  " + pad(mobile, 14) + pad(name, 12) + pad(uid, 9) + pad(String(game), 10) + pad(level, 10) + pad(star, 6) + pad(String(history), 8) + pad(list.length + " 关", 10));
}

log("");
log("--- 结论 ---");
log("  代码草稿共 " + totalDrafts + " 份，覆盖 " + accountsWithCode + " / " + users.length + " 个账号");
if (emptyCode.length) {
  log("  ! 有 " + emptyCode.length + " 个已登录账号在任何关卡都没有代码草稿: " + emptyCode.join(", "));
  log("    (如果这些账号是本次课的新学生，这是正常的；如果是已经做过题的老学生，");
  log("     说明旧版本的浏览器同步没有把代码传上服务器，见 README「升级后学生代码不见了」)");
} else {
  log("  所有已登录账号都有代码草稿，学生的程序都在服务器上");
}
log("");
log("  升级 / 迁移前后对比: 再跑一次本脚本，看 '数据文件' 那三行的 sha256 是否一致。");
log("  一致 = 升级没有改动任何学生数据。");
log("");
