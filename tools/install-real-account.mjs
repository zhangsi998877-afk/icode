// Installs the real learn_2026 account profile (captured from the live service)
// into the local replica so the given credentials work offline and carry the
// same identity, school, group and score the account actually has.
// Usage: ICODE_ACCT=... ICODE_PW=... node tools/install-real-account.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DATA = join(ROOT, "app", "data");
const ACCT = process.env.ICODE_ACCT;
const PW = process.env.ICODE_PW;
if (!ACCT || !PW) {
  console.error("set ICODE_ACCT and ICODE_PW");
  process.exit(1);
}

// Identity captured from the live service for this account on learn_2026
// (evidence/41-live-account/login-calls.json + evidence/46-fullflow/apis.json).
const PROFILE = {
  userId: 9000003,
  firstName: "测试学生",
  lastName: "",
  grade: 7,
  schoolName: "宜昌市猇亭区实验初级中学",
  areaId: 86,
  gameId: 26117712,      // Python中学组 — the group the account is registered for
  score: 182,
};

const seedPath = join(DATA, "seed.json");
const runtimePath = join(DATA, "runtime.json");
const seed = JSON.parse(readFileSync(seedPath, "utf8"));

const upsert = (list, match, value) => {
  const i = list.findIndex(match);
  if (i >= 0) list[i] = { ...list[i], ...value };
  else list.push(value);
};

upsert(seed.users, (u) => String(u.account) === ACCT, {
  userId: PROFILE.userId,
  account: ACCT,
  email: ACCT,
  password: PW,
  firstName: PROFILE.firstName,
  lastName: PROFILE.lastName,
  grade: PROFILE.grade,
  schoolName: PROFILE.schoolName,
  schoolCnName: PROFILE.schoolName,
  areaId: PROFILE.areaId,
  mobile: ACCT,
  userArea: 1,
  orgId: 0,
});
upsert(seed.eventUsers, (e) => e.userId === PROFILE.userId && String(e.eventCode) === "261177", {
  eventCode: "261177", userId: PROFILE.userId, gameId: PROFILE.gameId,
  competeType: 0, confirmed: 1, registeredAt: "2026-03-01 09:00:00.0",
});
upsert(seed.scores, (s) => s.userId === PROFILE.userId && Number(s.gameId) === PROFILE.gameId, {
  gameId: PROFILE.gameId, userId: PROFILE.userId, userName: PROFILE.firstName,
  schoolName: PROFILE.schoolName, areaId: PROFILE.areaId, score: PROFILE.score,
  updatedAt: "2026-09-01 10:00:00.0",
});

mkdirSync(DATA, { recursive: true });
writeFileSync(seedPath, JSON.stringify(seed, null, 1));

// Keep an already-created runtime DB in sync; otherwise delete it so the fresh
// seed is loaded on next boot.
if (existsSync(runtimePath)) {
  const db = JSON.parse(readFileSync(runtimePath, "utf8"));
  upsert(db.users, (u) => String(u.account) === ACCT, seed.users.find((u) => String(u.account) === ACCT));
  upsert(db.eventUsers, (e) => e.userId === PROFILE.userId && String(e.eventCode) === "261177",
    seed.eventUsers.find((e) => e.userId === PROFILE.userId && String(e.eventCode) === "261177"));
  upsert(db.scores, (s) => s.userId === PROFILE.userId && Number(s.gameId) === PROFILE.gameId,
    seed.scores.find((s) => s.userId === PROFILE.userId && Number(s.gameId) === PROFILE.gameId));
  db.counters = db.counters || {};
  db.counters.userId = Math.max(Number(db.counters.userId) || 0, PROFILE.userId);
  writeFileSync(runtimePath, JSON.stringify(db, null, 2));
  console.log("runtime.json updated");
} else {
  console.log("runtime.json absent; it will be built from seed.json on next start");
}
console.log(`installed ${ACCT} (userId ${PROFILE.userId}, ${PROFILE.firstName}, group ${PROFILE.gameId})`);
