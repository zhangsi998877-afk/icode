import { readFileSync, writeFileSync } from "node:fs";
const f = "./app/start.js";
let s = readFileSync(f, "utf8");

// 1) add practice/saveScore route before the default case
const anchor = `    default:
      return fail(404, "未实现的接口: " + route);`;
const added = `    // ---- local practice helper (replaces the external IDE the real site opens)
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

${anchor}`;
if (!s.includes(anchor)) throw new Error("anchor not found");
s = s.replace(anchor, added);

// 2) include practice/ in the API prefix matcher
s = s.replace(
  'const isApi = /^(foo|event|game|user|rank|mobile|sms|israel)\\//.test(pathname.replace(/^\\/+/, ""));',
  'const isApi = /^(foo|event|game|user|rank|mobile|sms|israel|practice)\\//.test(pathname.replace(/^\\/+/, ""));'
);

// 3) serve /data/* from app/data
const staticAnchor = `  // Static assets, exactly as served in production.`;
const dataBlock = `  // Local data used by the practice page.
  if (pathname.startsWith("/data/")) {
    const filePath = safeJoin(DATA, pathname.slice("/data/".length));
    if (filePath && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return sendFile(res, filePath);
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Not Found");
  }

${staticAnchor}`;
if (!s.includes(staticAnchor)) throw new Error("static anchor not found");
s = s.replace(staticAnchor, dataBlock);

writeFileSync(f, s);
console.log("start.js patched:", s.length, "bytes");
console.log("has practice route:", s.includes("practice/saveScore"));
console.log("api matcher ok:", s.includes("israel|practice"));
console.log("data route ok:", s.includes('pathname.startsWith("/data/")'));
