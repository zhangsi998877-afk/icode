import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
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
const bank = JSON.parse(readFileSync("./app/data/levels.json", "utf8"));
const J = { "content-type": "application/json" };

// hand-written reference solutions keyed by "<trackId>:<levelId>"
const SOL = {
  "26117711:1": "a, b = map(int, input().split())\nprint(a - b)\n",
  "26117711:61": "n, k = map(int, input().split())\nfor i in range(1, n + 1):\n    print(i * k)\n",
  "26117712:1": "a, b = map(int, input().split())\nprint(a - b)\n",
  "26117712:61": "n, k = map(int, input().split())\nfor i in range(1, n + 1):\n    print(i * k)\n",
};
let ok = 0, bad = 0;
for (const [gid, tr] of Object.entries(bank.tracks)) {
  const ids = tr.kind === "python" ? [1, 61] : [1, 25, 61, 97, 120];
  for (const n of ids) {
    const lv = tr.levels[n - 1];
    let payload, wrong;
    if (tr.kind === "python") {
      const sol = SOL[`${gid}:${lv.id}`];
      if (!sol) { console.log(`  SKIP ${gid} L${lv.id} (no hand solution)`); continue; }
      payload = { gameId: gid, levelId: lv.id, code: sol };
      wrong = { gameId: gid, levelId: lv.id, code: "print('WRONG')" };
    } else if (tr.kind === "blockly") {
      payload = { gameId: gid, levelId: lv.id, order: lv.answer };
      wrong = { gameId: gid, levelId: lv.id, order: lv.answer.length > 1 ? [...lv.answer].slice(1).concat(lv.answer[0]) : ["__bogus__"] };
    } else {
      payload = { gameId: gid, levelId: lv.id, choice: lv.answer };
      wrong = { gameId: gid, levelId: lv.id, choice: lv.choices.findIndex((_, i) => i !== lv.answer) };
    }
    const a = await call("/practice/check", { method: "POST", headers: J, body: JSON.stringify(payload) });
    const b = await call("/practice/check", { method: "POST", headers: J, body: JSON.stringify(wrong) });
    const p1 = a?.data?.passed === true, p2 = b?.data?.passed === false;
    if (p1 && p2) { ok++; } else { bad++; console.log(`  FAIL ${gid} L${lv.id} ${tr.kind} correct=${p1} wrongRejected=${p2} ${JSON.stringify(a?.data||a).slice(0,200)}`); }
  }
}
console.log(`JUDGE ok=${ok} fail=${bad}`);

