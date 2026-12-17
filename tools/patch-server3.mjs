import { readFileSync, writeFileSync } from "node:fs";
const f = "./app/start.js";
let s = readFileSync(f, "utf8");

const before = `function decorateEvent(ev) {
  if (!ev) return ev;
  const out = { ...ev, ...eventWindow(ev) };`;
const after = `// Rewrite absolute production asset URLs onto this local origin so the
// replica runs with no outbound network access.
function localizeAssetUrl(value) {
  if (typeof value !== "string") return value;
  if (!/^https?:\\/\\/(www\\.)?c\\.icode\\.org\\.cn\\//i.test(value)) return value;
  const rest = value.replace(/^https?:\\/\\/(www\\.)?c\\.icode\\.org\\.cn\\//i, "");
  return "http://" + CONFIG.host + ":" + CONFIG.port + "/" + rest;
}

function localizeEventAssets(ev) {
  if (!ev) return ev;
  const out = { ...ev };
  if (out.bgImg && !/^https?:\\/\\//i.test(out.bgImg)) {
    out.bgImg = localizeAssetUrl("https://c.icode.org.cn/statics/assets/backgrounds/std_bg_" + out.bgImg + ".jpg");
  } else {
    out.bgImg = localizeAssetUrl(out.bgImg);
  }
  if (out.url && out.url.includes("c.icode.org.cn")) out.url = localizeAssetUrl(out.url);
  return out;
}

function decorateEvent(ev) {
  if (!ev) return ev;
  let out = localizeEventAssets(ev);
  out = { ...out, ...eventWindow(out) };`;

if (!s.includes(before)) throw new Error("decorateEvent anchor not found");
s = s.replace(before, after);
writeFileSync(f, s);
console.log("patched asset localization");
