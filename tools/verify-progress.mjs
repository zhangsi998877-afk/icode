import { createHash } from "node:crypto";
const md5 = (s) => createHash("md5").update(String(s)).digest("hex");
const B = "http://127.0.0.1:8080";
let cookie = "";
async function call(p, o = {}) {
  const h = { ...(o.headers || {}) }; if (cookie) h.cookie = cookie;
  const r = await fetch(B + p, { ...o, headers: h, redirect: "manual" });
  const sc = r.headers.get("set-cookie"); if (sc) cookie = sc.split(";")[0];
  const t = await r.text(); try { return JSON.parse(t); } catch { return { raw: t.slice(0, 150) }; }
}
const ev = await call("/event/getEvent?channel=learn_2026");
const evc = ev.data.eventCode;
await call("/user/channel/userLogin", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ email: "student@local.test", password: md5("123456"), eventCode: evc }).toString() });
const J = { "content-type": "application/json" };
const gid = "26117711";
await call("/practice/saveProgress", { method: "POST", headers: J, body: JSON.stringify({ gameId: gid, levelId: 7, stars: 3 }) });
await call("/practice/saveProgress", { method: "POST", headers: J, body: JSON.stringify({ gameId: gid, levelId: 8, stars: 3 }) });
const pg = await call(`/practice/progress?eventCode=${evc}&gameId=${gid}`);
console.log("progress:", JSON.stringify(pg.data).slice(0, 220));
const lb = await call(`/rank/queryUserLeaderboard?eventCode=${evc}&gameId=${gid}`);
console.log("leaderboard top:", JSON.stringify((lb.data?.list || lb.data || []).slice(0, 2)).slice(0, 220));
const noAuth = await fetch(B + `/practice/progress?eventCode=${evc}&gameId=${gid}`);
console.log("progress without login status:", noAuth.status);
// unauthenticated saveProgress must be refused
const r2 = await fetch(B + "/practice/saveProgress", { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ gameId: gid, levelId: 9, stars: 3 }) });
console.log("saveProgress without login:", (await r2.json()).code, (await Promise.resolve("")));
