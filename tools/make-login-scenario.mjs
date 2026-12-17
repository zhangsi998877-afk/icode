import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const B = "http://127.0.0.1:8080";
const md5 = (s) => createHash("md5").update(String(s)).digest("hex");

const r = await fetch(B + "/user/channel/userLogin", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ email: "student@local.test", password: md5("123456"), eventCode: "261177" }).toString(),
});
const sid = (r.headers.get("set-cookie") || "").split(";")[0].split("=")[1];
console.log("login:", (await r.json()).code, "sid:", sid ? "ok" : "MISSING");
if (!sid) process.exit(1);

// reproduce exactly what login.vue stores in sessionStorage
const ev = await (await fetch(B + "/event/getEvent?channel=learn_2026")).json();
const eu = await (await fetch(B + "/event/getEventUser?eventCode=261177&competeType=0", {
  headers: { cookie: "icode_local_sid=" + sid },
})).json();
console.log("eventUser gameId:", eu.data && eu.data.gameId);
const gameId = String(eu.data.gameId);
const eventGames = ev.data.eventGames;

const lit = (v) => ({ source: "literal", value: String(v) });
const scenario = {
  browser: { mode: "launch", executable_path: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" },
  start_url: { url: B + "/learn_2026/userIndex" },
  storage: {
    cookies: [{
      name: "icode_local_sid", value: lit(sid),
      destination: { url: B + "/" },
      http_only: true, secure: false, same_site: "Lax",
    }],
    session_storage: [{
      origin: B,
      entries: [
        { name: "GameId_261177", value: lit(gameId) },
        { name: "eventGames", value: lit(JSON.stringify(eventGames)) },
        { name: "mode", value: lit(String(Math.floor(Number(gameId) / 10) % 10)) },
        { name: "userAccount", value: lit("student@local.test") },
      ],
    }],
    local_storage: [{ origin: B, entries: [{ name: "language", value: lit("zh") }] }],
  },
  actions: [{ step_id: "settle", action: "wait_for_timeout", duration_ms: 8000 }],
  capture: {
    at_end: ["dom", "accessibility", "url", "screenshot"],
    events: ["network", "console", "page-errors"],
  },
};
writeFileSync("./scenarios/03-logged-in.json", JSON.stringify(scenario, null, 2));
console.log("scenario written with gameId", gameId);

