// Static analysis of a mirrored Mars stage (cc.TiledMapAsset) -> expected scene entities.
//
// The game builds its scene in _onCreateTileMapHandler by walking every tile of every
// layer and branching on the tile's `tag` property (constants recovered from
// game/src/project.js). Reproducing that branch statically tells us what a level
// SHOULD contain, so it can be compared against what the running game actually builds.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const IMPORT_DIR = path.join(ROOT, "ide-live", "mirror", "ide", "static", "game", "res", "import");
const GAMECONFIG_DIR = path.join(ROOT, "ide-live", "gameconfig");
export const TAGS = JSON.parse(fs.readFileSync(path.join(ROOT, "tools", "lib", "tag-constants.json"), "utf8"));

const T = Object.fromEntries(Object.entries(TAGS).map(([k, v]) => [v, k]));
const shipTags = new Set(Object.keys(TAGS).filter((k) => k.startsWith("AIR_SHIP")).map((k) => TAGS[k]));
const flyerTags = new Set(Object.keys(TAGS).filter((k) => k.startsWith("FLYER")).map((k) => TAGS[k]));
const roleTags = new Set(Object.keys(TAGS).filter((k) => k.startsWith("ROLE_TAG")).map((k) => TAGS[k]));
const energyTags = new Set(Object.keys(TAGS).filter((k) => k.startsWith("ENERGY")).map((k) => TAGS[k]));
const pathTags = new Set(Object.keys(TAGS).filter((k) => k.startsWith("PATH_")).map((k) => TAGS[k]));
const groundLayers = new Set(["ground_1", "ground_50", "ground_100", "ground_150", "ground_200", "ground_250", "ground_300", "ground_350", "GROUND_1"]);

let stageIndex = null;
function index() {
  if (stageIndex) return stageIndex;
  stageIndex = new Map();
  for (const d of fs.readdirSync(IMPORT_DIR)) {
    const dir = path.join(IMPORT_DIR, d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) {
      const t = fs.readFileSync(path.join(dir, f), "utf8");
      const m = /"_name":"(stage_[\w-]+)"/.exec(t);
      if (m) stageIndex.set(m[1], t);
    }
  }
  return stageIndex;
}

export function analyzeRawLevel(rawLevel) {
  const t = index().get("stage_" + rawLevel);
  if (!t) return null;
  let asset;
  try { asset = JSON.parse(t); } catch { return null; }
  const xml = asset.tmxXmlStr || "";
  if (!xml) return null;

  // gid -> tag. A map may declare SEVERAL tilesets (e.g. a 1-tile "frame" sheet plus the
  // real "map2" sheet), each with its own firstgid offset, so every <tileset> must be read --
  // reading only the first silently yields an empty tag map.
  const gid2tag = new Map();
  for (const ts of xml.matchAll(/<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g)) {
    const base = +(/firstgid="(\d+)"/.exec(ts[1]) || [0, 1])[1];
    for (const m of ts[2].matchAll(/<tile\b([^>]*)>([\s\S]*?)<\/tile>/g)) {
      const id = +(/id="(\d+)"/.exec(m[1]) || [0, -1])[1];
      const tag = /name="tag"\s+value="(-?\d+)"/.exec(m[2]) || /name="tag"\s+value="([^"]*)"/.exec(m[2]);
      if (id >= 0 && tag) gid2tag.set(base + id, +tag[1]);
    }
  }

  const out = {
    rawLevel, layers: [], walkTiles: 0,
    ship: 0, flyer: 0, dev: 0, energy: 0, path: 0, solar: 0, start: 0, ornament: 0,
  };
  for (const m of xml.matchAll(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g)) {
    const layerName = ((/name="([^"]*)"/.exec(m[1]) || [])[1] || "").trim();
    const data = /<data[^>]*>([\s\S]*?)<\/data>/.exec(m[2]);
    out.layers.push(layerName);
    if (!data) continue;
    let layerTiles = 0;
    for (const cell of data[1].split(",")) {
      const gid = +cell.trim();
      if (!gid || isNaN(gid)) continue;
      const tag = gid2tag.get(gid);
      if (tag === undefined) { layerTiles++; continue; }
      layerTiles++;
      if (groundLayers.has(layerName)) out.walkTiles++;
      if (tag === TAGS.START_TAG) out.start++;
      else if (shipTags.has(tag)) out.ship++;
      else if (flyerTags.has(tag)) out.flyer++;
      else if (roleTags.has(tag)) out.dev++;
      else if (energyTags.has(tag)) out.energy++;
      else if (pathTags.has(tag)) out.path++;
      else if (tag === TAGS.FLOOR_SOLAR) out.solar++;
      else if (String(T[tag] || "").startsWith("ORNAMENT")) out.ornament++;
    }
    if (!layerTiles) { /* empty layer still recorded above */ }
  }
  return out;
}

export function sheetFor(gameId) {
  const p = path.join(GAMECONFIG_DIR, `${gameId}.json`);
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8")).Mars_MarsSheetData || null;
}

export function levelRaw(gameId, level) {
  const s = sheetFor(gameId);
  if (!s || !s[String(level)]) return null;
  return s[String(level)].rawLevel;
}
