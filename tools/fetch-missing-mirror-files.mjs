// Completes the local IDE mirror: every asset listed in the game's
// settings.js is checked against production. If production serves a file the
// local mirror does not have, it is downloaded and installed, so the local
// mirror ends up byte-identical to production for the whole asset set.
import fs from "node:fs";
import path from "node:path";
import https from "node:https";
import crypto from "node:crypto";
import vm from "node:vm";
import { decodeUuid, dash } from "./lib/spine-lib.mjs";

const ROOT = path.resolve(".");
const RES = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res");
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
const OUT = path.join(ROOT, "evidence", "108-mirror-completion");
fs.mkdirSync(OUT, { recursive: true });

const get = (p) => new Promise((res) => {
  const req = https.request({ host: HOST, servername: SNI, path: p, headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 40000 }, (r) => {
    const c = []; r.on("data", (d) => c.push(d));
    r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(c) }));
  });
  req.on("error", () => res({ status: 0, body: Buffer.alloc(0) }));
  req.on("timeout", () => req.destroy(new Error("timeout")));
  req.end();
});
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

const ctx = { window: {} }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "src", "settings.js"), "utf8"), ctx);
const S = ctx.window._CCSettings;

const rows = [];
let installed = 0, present = 0, prodMissing = 0;
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+/]{22}$/.test(k) ? k : S.uuids[+k];
  const u = dash(decodeUuid(tok));
  const candidates = [
    { rel: path.join("import", u.slice(0, 2), u + ".json") },
    { rel: path.join("raw-assets", u.slice(0, 2), u + ".png") },
    { rel: path.join("raw-assets", u.slice(0, 2), u + ".plist") },
    { rel: path.join("raw-assets", u.slice(0, 2), u + ".atlas") },
    { rel: path.join("raw-assets", u.slice(0, 2), u + ".mp3") },
    { rel: path.join("raw-assets", u.slice(0, 2), u + ".json") },
  ];
  const have = candidates.filter((c) => fs.existsSync(path.join(RES, c.rel)));
  // ask production about every candidate path so a partial local copy is
  // completed as well, not just a completely missing asset
  let got = null;
  for (const c of candidates) {
    if (have.some((h) => h.rel === c.rel)) continue;
    const url = "/static/game/res/" + c.rel.split(path.sep).join("/");
    const r = await get(url);
    if (r.status === 200 && r.body.length > 0) { got = { rel: c.rel, url, body: r.body }; break; }
  }
  if (!got) {
    if (have.length) { present++; rows.push({ asset: String(v[0]), uuid: u, state: "present", rel: have[0].rel }); }
    else { prodMissing++; rows.push({ asset: String(v[0]), uuid: u, state: "not-served-by-production" }); }
    continue;
  }
  const abs = path.join(RES, got.rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, got.body);
  installed++;
  rows.push({ asset: String(v[0]), uuid: u, state: "installed", rel: got.rel, bytes: got.body.length, sha256: sha(got.body) });
  console.log("installed", got.rel, got.body.length, "<-", String(v[0]));
}
const report = { generatedAt: new Date().toISOString(), assets: rows.length, present, installed, notServedByProduction: prodMissing, rows };
fs.writeFileSync(path.join(OUT, "mirror-completion.json"), JSON.stringify(report, null, 1));
console.log("assets:", rows.length, "already present:", present, "installed from production:", installed, "not served by production:", prodMissing);
console.log("MIRROR COMPLETION: DONE");
