import { createHash } from "node:crypto";
const B = "http://127.0.0.1:8080";
const md5 = (s) => createHash("md5").update(String(s)).digest("hex");
let cookie = "";

async function call(path, opts = {}) {
  const headers = { ...(opts.headers || {}) };
  if (cookie) headers.cookie = cookie;
  const r = await fetch(B + path, { ...opts, headers, redirect: "manual" });
  const sc = r.headers.get("set-cookie");
  if (sc) cookie = sc.split(";")[0];
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, json, text };
}

const step = (n, v) => console.log(String(n).padEnd(34), v);

let r = await call("/foo/getTime");
step("foo/getTime", r.text);

r = await call("/event/getEvent?channel=learn_2026");
step("event/getEvent", `code=${r.json.code} title=${r.json.data.eventTitle} signup=${r.json.data.registerOpen}`);

const evCode = r.json.data.eventCode;

r = await call("/user/channel/userLogin", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ email: "student@local.test", password: md5("123456"), eventCode: evCode }).toString(),
});
step("user/channel/userLogin", `code=${r.json.code} msg=${r.json.msg || ""} cookie=${cookie.slice(0, 22)}...`);

r = await call("/event/getEventUser?eventCode=" + evCode + "&competeType=0");
step("event/getEventUser", `code=${r.json.code} gameId=${r.json.data && r.json.data.gameId}`);

r = await call("/user/queryUserInfo");
step("user/queryUserInfo", `code=${r.json.code} name=${r.json.data && r.json.data.firstName}`);

const gameId = r2 => r2;
r = await call("/game/queryGameInfo?gameId=26117701");
step("game/queryGameInfo", `code=${r.json.code} mode=${r.json.data && r.json.data.gameMode} needPwd=${r.json.data && r.json.data.needPassword} start=${r.json.data && r.json.data.startTimestamp}`);

r = await call("/game/queryUserGameScore?gameId=26117701");
step("game/queryUserGameScore", `code=${r.json.code} score=${r.json.data && r.json.data.score}`);

r = await call("/rank/queryUserLeaderboard?pageStart=0&pageSize=5&gameId=26117701&areaId=");
step("rank/queryUserLeaderboard", `code=${r.json.code} total=${r.json.total} rows=${(r.json.data||[]).length}`);

r = await call("/rank/querySchoolLeaderboard?pageStart=0&pageSize=5&eventCode=" + evCode);
step("rank/querySchoolLeaderboard", `code=${r.json.code} total=${r.json.total} top=${r.json.data && r.json.data[0] && r.json.data[0].schoolName}`);

r = await call("/user/checkGamePassword?gameId=26117701&password=8888");
step("user/checkGamePassword", `code=${r.json.code}`);

r = await call("/user/enterGame", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ mode: "0", gameId: "26117701", channel: "learn_2026" }).toString(),
});
step("user/enterGame", `code=${r.json.code}`);

r = await call("/practice/saveScore", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ gameId: "26117701", score: "950" }).toString(),
});
step("practice/saveScore", `code=${r.json.code} score=${r.json.data && r.json.data.score}`);

r = await call("/rank/queryUserLeaderboard?pageStart=0&pageSize=5&gameId=26117701&areaId=");
step("rank after save", (r.json.data || []).map((x) => `${x.rank}.${x.userName}=${x.score}`).join("  "));

r = await call("/user/logout", { method: "POST" });
step("user/logout", `code=${r.json.code}`);
