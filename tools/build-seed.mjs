import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const raw = JSON.parse(readFileSync(join(ROOT, "evidence/api/event-getEvent-learn_2026.json"), "utf8"));
const ev = raw.data;

// Build game records from eventGames, mirroring game/queryGameInfo shape used by userIndex.vue
const games = ev.eventGames.map((g, idx) => ({
  gameId: g.gameId,
  eventId: g.eventId,
  eventCode: ev.eventCode,
  gameName: g.gameName,
  aliasName: g.aliasName,
  gameMode: g.mode,                 // 0 blockly, 1 python, 2 c++
  levelProgress: g.levelProgress,
  minGrade: g.minGrade,
  maxGrade: g.maxGrade,
  gameType: 1,
  startTimestamp: Math.floor(new Date(ev.startTime.replace(" ", "T")).getTime() / 1000),
  endTimestamp: Math.floor(new Date(ev.endTime.replace(" ", "T")).getTime() / 1000),
  gamePassword: "8888",             // local practice race password
  rankOpen: false,
}));

// Practice users for local login (md5 of "123456" etc. computed at register time; seed plain)
const users = [
  {
    userId: 10001, account: "student@local.test", email: "student@local.test",
    password: "123456", firstName: "本地学员", grade: 4, age: 10,
    schoolName: "ICode 本地练习学校", schoolCnName: "ICode 本地练习学校",
    areaId: 86, mobile: "13800000001", userArea: 1, orgId: 0,
  },
  {
    userId: 10002, account: "teacher@local.test", email: "teacher@local.test",
    password: "123456", firstName: "本地教师", grade: 9, age: 15,
    schoolName: "ICode 本地练习学校", schoolCnName: "ICode 本地练习学校",
    areaId: 86, mobile: "13800000002", userArea: 1, orgId: 0,
  },
];

// Event-user enrolment (event/getEventUser) per user per game
const eventUsers = [];
users.forEach((u, i) => {
  const g = games[i % games.length];
  eventUsers.push({
    eventCode: ev.eventCode, userId: u.userId, gameId: g.gameId,
    competeType: 0, confirmed: 1, registeredAt: "2026-02-27 09:00:00.0",
  });
});

// Scores for game/queryUserGameScore + leaderboards
const scores = eventUsers.map((eu, i) => ({
  gameId: eu.gameId, userId: eu.userId, userName: users[i].firstName,
  schoolName: users[i].schoolName, areaId: users[i].areaId,
  score: 860 - i * 130, updatedAt: "2026-09-01 10:00:00.0",
}));

// Fake broader leaderboard population so 排行榜 has realistic content
const SURNAME = "赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕施张孔曹严华金魏陶姜";
const GIVEN = "小明小红小强小丽小宇小欣小杰小芳小涛小燕小超小敏";
for (let i = 0; i < 60; i++) {
  const g = games[i % games.length];
  const name = SURNAME[i % SURNAME.length] + GIVEN[(i * 7) % GIVEN.length];
  scores.push({
    gameId: g.gameId, userId: 20000 + i, userName: name,
    schoolName: ["第一实验小学", "育才中学", "城北小学", "外国语学校", "第三中学"][i % 5],
    areaId: 86 + (i % 5), score: 1000 - i * 7,
    updatedAt: "2026-09-01 10:00:00.0",
  });
}

const seed = {
  generatedAt: new Date().toISOString(),
  source: "captured from https://service.icode.org.cn/event/getEvent?channel=learn_2026",
  events: { [ev.channel]: ev },
  games,
  users,
  eventUsers,
  scores,
  sessions: {},
  verifyCodes: {},
};

mkdirSync(join(ROOT, "app/data"), { recursive: true });
writeFileSync(join(ROOT, "app/data/seed.json"), JSON.stringify(seed, null, 2));
console.log("seed written:",
  "events", Object.keys(seed.events).length,
  "games", games.length,
  "users", users.length,
  "eventUsers", eventUsers.length,
  "scores", scores.length);
console.log("game modes:", [...new Set(games.map(g => g.gameMode))].join(","));
