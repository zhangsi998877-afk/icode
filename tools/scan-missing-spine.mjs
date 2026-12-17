import fs from "fs";
import path from "path";
import { decodeUuid, dash, parseAtlas } from "./lib/spine-lib.mjs";

const RES = "ide-live/mirror/ide/static/game/res";
const S = JSON.parse(fs.readFileSync("tools/tmp-settings.json", "utf8"));

// uuids that resolve either as a standalone import/raw file or via a pack
const packed = new Set();
for (const arr of Object.values(S.packedAssets)) for (const v of arr) packed.add(typeof v === "string" ? v : S.uuids[v]);
function fileFor(tok) {
  if (!tok) return null;
  const d = dash(decodeUuid(tok));
  for (const sub of ["import", "raw-assets"]) {
    const dir = path.join(RES, sub, d.slice(0, 2));
    if (!fs.existsSync(dir)) continue;
    const hit = fs.readdirSync(dir).filter((f) => f.startsWith(d));
    if (hit.length) return { sub, file: path.join(dir, hit[0]) };
  }
  return null;
}

const byPath = {};
for (const [k, v] of Object.entries(S.rawAssets.assets)) {
  const tok = /^[0-9a-zA-Z+\/]{22}$/.test(k) ? k : S.uuids[+k];
  (byPath[v[0]] ||= []).push({ key: k, type: v[1], tok });
}

const out = [];
for (const [p, list] of Object.entries(byPath)) {
  if (!/^sp\/(.+\/)?skeleton\.json$/.test(p)) continue;
  const e = list[0];
  if (packed.has(e.tok) || fileFor(e.tok)) continue;
  const base = p.replace(/\.json$/, "");
  const atlas = byPath[base + ".atlas"]?.[0];
  const tex = byPath[base + ".png"]?.[0];
  const af = fileFor(atlas?.tok);
  const tf = fileFor(tex?.tok);
  if (!af || af.sub !== "raw-assets" || !tf) { console.log("SKIP (missing atlas/texture):", p); continue; }
  const uuid = dash(decodeUuid(e.tok));
  out.push({
    path: p,
    uuidToken: e.tok,
    target: path.join(RES, "import", uuid.slice(0, 2), uuid + ".json"),
    targetRel: "static/game/res/import/" + uuid.slice(0, 2) + "/" + uuid + ".json",
    atlasFile: af.file,
    textureTok: tex.tok,
    textureFile: tf.file,
  });
}

out.sort((a, b) => a.path.localeCompare(b.path));
fs.writeFileSync("tools/lib/missing-spine.json", JSON.stringify(out, null, 1));
console.log("missing spine skeletons to repair:", out.length);
for (const o of out) console.log("  ", o.path.padEnd(32), "->", o.targetRel);

