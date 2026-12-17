// Guard: this tool FABRICATED cc.SpriteFrame wrappers (full-texture rect) for map/* assets,
// which made tilesets/ship art render wrongly. Authentic production bytes are now installed
// by tools/install-authentic-assets.mjs. This tool is retained for history only and refuses
// to overwrite authentic files.
//
// To re-apply production bytes:
//   node tools/fetch-prod-bytes.mjs        (download production copies)
//   node tools/install-authentic-assets.mjs (install them over the mirror)
import fs from "node:fs";
console.error("REFUSING TO RUN: build-map-spriteframes.mjs fabricates SpriteFrames and is known to corrupt map art.");
console.error("Use tools/install-authentic-assets.mjs instead (production bytes).");
process.exit(2);
