const fs = require("fs");
let s = fs.readFileSync("tools/compare-prod-local.mjs", "utf8");
s = s.replace(
`  const m = window._map;
  const ships = [], devs = [];
  (function walk(n) { for (const c of n.children) {`,
`  const m = window._map;
  const ships = [], devs = [];
  if (!m) return { out, ships, devs, hasMap: false, canvas: { w: cc.game.canvas.width, h: cc.game.canvas.height } };
  (function walk(n) { for (const c of n.children) {`);
s = s.replace(
`  return { out, ships, devs, canvas: { w: cc.game.canvas.width, h: cc.game.canvas.height } };
};`,
`  return { out, ships, devs, hasMap: true, canvas: { w: cc.game.canvas.width, h: cc.game.canvas.height } };
};`);
s = s.replace(
`const AB = async (page, canvas) => {`,
`const AB = async (page, canvas) => {
  const hasMap = await page.evaluate(() => !!window._map);
  if (!hasMap) return { changed: -1, bbox: null, noMap: true };`);
s = s.replace(
`  identical: onlyLocal.length === 0 && onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,`,
`  localHasMap: local.graph.hasMap, prodHasMap: prod.graph.hasMap,
  identical: onlyLocal.length === 0 && onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,`);
s = s.replace(
`console.log(JSON.stringify({ identical: result.identical,`,
`console.log(JSON.stringify({ localHasMap: result.localHasMap, prodHasMap: result.prodHasMap, identical: result.identical,`);
fs.writeFileSync("tools/compare-prod-local.mjs", s);
console.log("patched");
