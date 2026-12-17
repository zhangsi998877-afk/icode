// Deep property diff of the map subtree between the hung cold load and the
// working reload: what does the engine know differently?
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";
const GAME = "26116611", LEVEL = 7;
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const OUT = path.join("evidence", "127-hang-detect", "deep");
fs.mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const gi = (await (await fetch(BASE + "/game/queryGameInfo", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "139" + String(Date.now()).slice(-8);
const reg = await fetch(BASE + "/portal/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "dp", grade: 4, language: "python" }) });
const rb = await reg.json();
const raw = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = raw.join(";").match(/icode_local_sid=([^;]+)/)[1];
const DUMP = () => {
  const cc = window.cc; const rows = [];
  const sc = cc.director.getScene();
  (function walk(n, p) {
    const rec = { p, name: n.name };
    for (const k of Object.keys(n)) {
      const v = n[k];
      if (v === null || v === undefined) { rec[k] = String(v); continue; }
      const t = typeof v;
      if (t === "number" || t === "boolean" || t === "string") rec[k] = v;
      else if (t === "object") {
        if (Array.isArray(v)) rec[k] = "[" + v.length + "]";
        else if (v instanceof cc.Node) rec[k] = "node:" + v.name;
        else if (v instanceof cc.Component) rec[k] = "comp:" + (v.constructor && v.constructor.name);
        else if (v instanceof cc.SpriteFrame) rec[k] = "sf:" + v.name;
        else rec[k] = "obj:" + Object.keys(v).length;
      } else rec[k] = t;
    }
    // components
    const comps = [];
    for (const c of n._components || []) {
      const cr = { ctor: c.constructor && c.constructor.name };
      for (const k of Object.keys(c)) {
        const v = c[k]; const t = typeof v;
        if (v === null || v === undefined) cr[k] = String(v);
        else if (t === "number" || t === "boolean" || t === "string") cr[k] = v;
        else if (t === "object") {
          if (Array.isArray(v)) cr[k] = "[" + v.length + "]";
          else if (v instanceof cc.Node) cr[k] = "node:" + v.name;
          else if (v instanceof cc.SpriteFrame) cr[k] = "sf:" + v.name;
          else if (v instanceof cc.Texture2D) cr[k] = "tex:" + (v.getElement ? (v.getElement().width + "x" + v.getElement().height) : "?");
          else cr[k] = "obj:" + Object.keys(v).length;
        } else cr[k] = t;
      }
      comps.push(cr);
    }
    rec.__comps = comps;
    rows.push(rec);
    for (const c of n.children) walk(c, p + "/" + c.name);
  })(sc, sc.name);
  return rows;
};
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
await fetch(IDE + "/_local/level?gameId=" + GAME + "&level=" + LEVEL + "&userId=" + rb.data.userId);
await page.goto(IDE + "/?highLevel=1&mode=" + gi.gameMode + "&game=" + GAME + "&channel=2026_global", { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const cold = await page.evaluate(DUMP);
await page.reload({ waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 90000);
await page.waitForTimeout(12000);
const warm = await page.evaluate(DUMP);
fs.writeFileSync(path.join(OUT, "cold.json"), JSON.stringify(cold, null, 1));
fs.writeFileSync(path.join(OUT, "warm.json"), JSON.stringify(warm, null, 1));
const idx = (rows) => { const o = {}; for (const r of rows) o[r.p] = r; return o; };
const A = idx(cold), B = idx(warm);
const keys = new Set([...Object.keys(A), ...Object.keys(B)]);
let n = 0;
for (const k of keys) {
  const a = A[k], b = B[k];
  if (!a || !b) { log("ONLY IN " + (a ? "COLD" : "WARM") + ": " + k); n++; continue; }
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa !== sb) {
    // find differing fields
    const fields = new Set([...Object.keys(a), ...Object.keys(b)]);
    const diffs = [];
    for (const f of fields) { if (f === "__comps") continue; if (JSON.stringify(a[f]) !== JSON.stringify(b[f])) diffs.push(f + ": " + JSON.stringify(a[f]) + " => " + JSON.stringify(b[f])); }
    if (diffs.length) { log("DIFF " + k + " :: " + diffs.join(" | ")); n++; }
  }
}
log("total differing nodes: " + n + " (cold " + cold.length + " warm " + warm.length + ")");
await browser.close();
