// Install authentic production bytes over the locally fabricated/downscaled mirror assets.
//  - 31 res/import/**.json  : cc.SpriteFrame wrappers that were fabricated with full-texture rects
//  - 33 static/images/*.png : local copies were downscaled/placeholder versions of the real art
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const MIRROR = path.join("ide-live", "mirror", "ide");
const OUT = path.join("evidence", "98-prod-bytes");
const BACKUP = path.join("evidence", "98-fabricated-backup");
fs.mkdirSync(BACKUP, { recursive: true });

const rep = JSON.parse(fs.readFileSync(path.join(OUT, "fetch-report.json"), "utf8"));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const log = [];
let installed = 0, skipped = 0;

for (const r of rep) {
  if (r.rel === "index.html") { skipped++; continue; }
  if (!r.rel.endsWith(".json") && !r.rel.endsWith(".png")) { skipped++; continue; }
  const dest = path.join(MIRROR, r.rel);
  const prodFile = path.join(OUT, r.rel.split("/").join("__"));
  if (!fs.existsSync(prodFile)) { console.log("no prod bytes:", r.rel); skipped++; continue; }
  if (!fs.existsSync(dest)) { console.log("dest missing:", r.rel); skipped++; continue; }
  const prod = fs.readFileSync(prodFile);
  const local = fs.readFileSync(dest);
  if (sha(prod) === sha(local)) { skipped++; continue; }
  const bak = path.join(BACKUP, r.rel.split("/").join("__"));
  fs.mkdirSync(path.dirname(bak), { recursive: true });
  fs.copyFileSync(dest, bak);
  fs.writeFileSync(dest, prod);
  installed++;
  log.push({ rel: r.rel, oldBytes: local.length, newBytes: prod.length, oldSha: sha(local), newSha: sha(prod) });
  console.log("installed", r.rel, local.length, "->", prod.length);
}
fs.writeFileSync(path.join("evidence", "98-install-log.json"), JSON.stringify({ installed, skipped, log }, null, 1));
console.log("\ninstalled:", installed, " skipped:", skipped);
