// Verify the IDE submission path end-to-end without a browser: log in via the API, craft the exact
// AES-256-ECB/PKCS7 payload the IDE sends to game/updateGameInfo, POST it, and confirm the local
// backend decrypts it, advances the level and persists stars.
import crypto from "node:crypto";
const BASE = process.env.LOCAL_IDE_BASE || "http://127.0.0.1:8081";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const KEY = "9a12100b0457ca48db65c9257a760b9c"; // literal in build.c59ff474.js

function encrypt(obj) {
  const plain = encodeURIComponent(JSON.stringify(obj));
  const c = crypto.createCipheriv("aes-256-ecb", Buffer.from(KEY, "utf8"), null);
  c.setAutoPadding(true);
  return Buffer.concat([c.update(Buffer.from(plain, "utf8")), c.final()]).toString("base64");
}
function cookieFrom(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [res.headers.get("set-cookie")];
  const m = (raw || []).join(";").match(/icode_local_sid=([^;]+)/);
  return m ? m[1] : "";
}

// 1) login
const lr = await fetch(`${BASE}/user/channel/userLogin`, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ account: process.env.ICODE_ACCT, password: process.env.ICODE_PW, channel: "learn_2026" }),
});
const sid = cookieFrom(lr);
log("login:", lr.status, "sid=" + sid.slice(0, 10) + "…");
if (!sid) { log("FAIL: no session cookie"); process.exit(1); }

// 2) read current level the IDE would be on
const qi = await (await fetch(`${BASE}/game/queryUserGameInfo`, {
  method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: `icode_local_sid=${sid}` },
  body: new URLSearchParams({ mode: "1", gameId: "26117712" }),
})).json();
let level = qi.data.levelId;
log("current levelId:", level);

// The account may already sit on the last level (a full offline sweep does that),
// and the last level cannot advance any further. Move the pointer back to
// level 1 for the duration of the test and restore it afterwards, so the check
// stays meaningful without wiping the account's stars/history.
const prog = await (await fetch(`${BASE}/_local/progress?gameId=26117712`, {
  headers: { cookie: `icode_local_sid=${sid}` },
})).json();
const maxLevel = prog.data.maxLevel || 120;
let restoreTo = null;
if (Number(level) >= maxLevel) {
  restoreTo = level;
  await (await fetch(`${BASE}/_local/level?gameId=26117712&level=1`, {
    headers: { cookie: `icode_local_sid=${sid}` },
  })).json();
  log("account was on the last level; pointer moved to 1 for the test (will restore to " + restoreTo + ")");
  const qi1 = await (await fetch(`${BASE}/game/queryUserGameInfo`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: `icode_local_sid=${sid}` },
    body: new URLSearchParams({ mode: "1", gameId: "26117712" }),
  })).json();
  level = qi1.data.levelId;
}

// 3) submit a clear for that level (star 3) exactly like the IDE
const payload = {
  levelId: level, isClear: 1, totalTime: 42, codeTxt: "Dev.step(3)",
  curLine: 1, configLine: 19, curSteps: 3, configSteps: 146,
  star: 3, isLastLevel: 0, gameId: 26117712, mode: 1, version: 2025,
};
const body = JSON.stringify(encrypt(payload));
const sr = await fetch(`${BASE}/game/updateGameInfo`, {
  method: "POST", headers: { "Content-Type": "application/json", cookie: `icode_local_sid=${sid}` }, body,
});
const sj = await sr.json();
log("submit response:", JSON.stringify(sj));

// 4) re-read to confirm it advanced
const qi2 = await (await fetch(`${BASE}/game/queryUserGameInfo`, {
  method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", cookie: `icode_local_sid=${sid}` },
  body: new URLSearchParams({ mode: "1", gameId: "26117712" }),
})).json();
log("after submit -> levelId:", qi2.data.levelId, "score:", qi2.data.score, "star:", qi2.data.star);

if (restoreTo) {
  await (await fetch(`${BASE}/_local/level?gameId=26117712&level=${restoreTo}`, {
    headers: { cookie: `icode_local_sid=${sid}` },
  })).json();
  log("pointer restored to", restoreTo);
}

const advanced = qi2.data.levelId === level + 1 && qi2.data.score >= 3;
log(advanced && sj.code === 0 ? "PASS" : "FAIL");
// A hard process.exit() here tears down undici's keep-alive sockets mid-close and
// trips a libuv assertion (UV_HANDLE_CLOSING) that masks the real exit code.
// Let the loop drain naturally instead and just carry the verdict in exitCode.
process.exitCode = advanced && sj.code === 0 ? 0 : 1;
