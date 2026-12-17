// Finish the transparency fix: the level map's close button (.del) and the map panel were
// art-only, so with the art missing the map had NO visible way to close while .chkMask
// (position:fixed, full viewport, z-index 1000) swallowed every click. Also make the map
// surfaces fully opaque instead of the 94%/55% alphas used in the first pass.
const fs = require("node:fs");
const p = "ide-live/mirror/ide/static/local-ui.css";
let s = fs.readFileSync(p, "utf8");

const oldMap = `/* ---------------------------------------------------------------- level map */
.chkBOx {
  background-color: rgba(10, 28, 48, 0.94) !important;
  background-image: none !important;
  border: 2px solid var(--lc-blue) !important;
  border-radius: 16px !important;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5) !important;
}

/* each carousel page is a track; give it a real surface so the level pips read */
.el-carousel__item {
  background-color: rgba(22, 57, 92, 0.55) !important;
  background-image: none !important;
  border-radius: 12px !important;
}
.horselight01 {
  background-color: transparent !important;
}`;

const newMap = `/* ---------------------------------------------------------------- level map
 * .chkMask is position:fixed over the whole viewport at z-index 1000, so anything the
 * map fails to draw is not merely ugly -- it is unusable. Everything reachable from
 * inside the mask therefore gets a real, opaque, labelled surface. */
.chkBOx {
  background-color: #0a1c30 !important;
  background-image: none !important;
  border: 2px solid var(--lc-blue) !important;
  border-radius: 16px !important;
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.5) !important;
}

/* the map's close control is <div class="del"> painted with images/menuDel.png.
 * Without that art it is a 100x93 invisible target, and since the mask covers the
 * page there is then no way back into the IDE. Draw it. */
.del {
  background-color: var(--lc-red) !important;
  background-image: none !important;
  border: 2px solid #ffd7d2 !important;
  border-radius: 50% !important;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.5) !important;
  cursor: pointer !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
}
.del::after {
  content: "\\2715";
  color: #fff !important;
  font-size: 46px !important;
  font-weight: 700 !important;
  line-height: 1 !important;
}
.del:hover {
  background-color: #f2695c !important;
  transform: scale(1.06);
}

/* score pill at the top of the map */
.mark {
  background-color: var(--lc-navy-2) !important;
  border: 2px solid var(--lc-cyan) !important;
  border-radius: 10px !important;
  color: var(--lc-gold) !important;
  font-weight: 700 !important;
  padding: 4px 12px !important;
}

/* the four map tabs (关卡地图 / 操作说明 / 知识回顾 / 背景故事) */
.map,
.map.description {
  background-color: var(--lc-navy-2) !important;
  background-image: none !important;
  border: 1px solid var(--lc-blue) !important;
  border-radius: 10px !important;
  color: #fff !important;
}
.map:hover {
  background-color: #1d4e7d !important;
}

/* each carousel page is a track; give it a real surface so the level pips read */
.el-carousel__item {
  background-color: #16395c !important;
  background-image: none !important;
  border-radius: 12px !important;
}
.horselight01 {
  background-color: transparent !important;
}

/* the little arrows are art too */
.leftArrow,
.rightArrow,
.arrow {
  background-color: var(--lc-blue) !important;
  background-image: none !important;
  border-radius: 8px !important;
  opacity: 1 !important;
}`;

if (!s.includes(oldMap)) throw new Error("map anchor not found");
s = s.replace(oldMap, newMap);
fs.writeFileSync(p, s);
console.log("local-ui.css: map surfaces + close button added");
