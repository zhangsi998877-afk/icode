const fs = require("fs");
let s = fs.readFileSync("tools/compare-prod-local.mjs", "utf8");
s = s.replace(
`const lm = new Map(local.graph.out.map(r => [key(r), r])), pm = new Map(prod.graph.out.map(r => [key(r), r]));
const onlyLocal = [...lm.keys()].filter(k => !pm.has(k));
const onlyProd = [...pm.keys()].filter(k => !lm.has(k));
const same = [...lm.keys()].filter(k => pm.has(k)).length;`,
`function diff(keyFn) {
  const lm = new Map(local.graph.out.map(r => [keyFn(r), r])), pm = new Map(prod.graph.out.map(r => [keyFn(r), r]));
  const ol = [...lm.keys()].filter(k => !pm.has(k));
  const op = [...pm.keys()].filter(k => !lm.has(k));
  const same = [...lm.keys()].filter(k => pm.has(k)).length;
  return { matched: same, onlyLocal: ol, onlyProd: op };
}
const strict = diff((r) => r.path + "|" + r.name + "|" + r.world.join(",") + "|" + (r.frame ? r.frame.name + ":" + r.frame.uuid : "") + "|" + (r.skeleton || ""));
// Sibling index can differ by one when one entity is created a tick earlier.
// Compare the CONTENT set (name + world + frame + skeleton), not the child order.
const loose = diff((r) => r.name + "|" + r.world.join(",") + "|" + (r.frame ? r.frame.name : "") + "|" + (r.skeleton || "") + "|" + r.active);
const onlyLocal = strict.onlyLocal, onlyProd = strict.onlyProd, same = strict.matched;`);
s = s.replace(
`  identical: onlyLocal.length === 0 && onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,
};`,
`  identical: onlyLocal.length === 0 && onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,
  contentIdentical: loose.onlyLocal.length === 0 && loose.onlyProd.length === 0 && local.graph.out.length === prod.graph.out.length,
  looseMatched: loose.matched, looseOnlyLocal: loose.onlyLocal, looseOnlyProd: loose.onlyProd,
  localGraph: local.graph.out, prodGraph: prod.graph.out,
};`);
s = s.replace(
`console.log(JSON.stringify({ identical: result.identical,`,
`console.log(JSON.stringify({ identical: result.identical, contentIdentical: result.contentIdentical, looseMatched: result.looseMatched, looseOnlyLocal: result.looseOnlyLocal.slice(0, 8), looseOnlyProd: result.looseOnlyProd.slice(0, 8),`);
fs.writeFileSync("tools/compare-prod-local.mjs", s);
console.log("patched");
