import { readFileSync, writeFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname, extname } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const MIRROR = join(ROOT, "mirror/static/js");
const OUT = join(ROOT, "recovered");
const BAD = /[<>:"|?*]/g;

function sanitize(rel) {
  rel = rel.replace(/^webpack:\/\/\//, "").replace(/^\.\//, "");
  if (rel.startsWith("webpack:///")) rel = rel.slice("webpack:///".length);
  rel = rel.split("?")[0].replace(/\\/g, "/");
  if (rel.includes("node_modules/")) rel = "node_modules/" + rel.split("node_modules/")[1];
  else { const i = rel.indexOf("src/"); if (i >= 0) rel = rel.slice(i); }
  const out = [];
  for (let s of rel.split("/")) {
    if (!s || s === "." || s === "..") continue;
    let n = s.replace(BAD, "_").replace(/^\.+/, "_").replace(/[ .]+$/, "");
    if (n) out.push(n);
  }
  while (out.length && /^[.^$*]+$/.test(out.at(-1))) out.pop();
  return out.length ? out.join("/") : null;
}

const ASSET_EXT = new Set([".png",".jpg",".jpeg",".gif",".svg",".ico",".woff",".woff2",".ttf",".eot",".mp3",".mp4"]);
const INLINE_RE = /^module\.exports\s*=\s*"data:([^;]+);base64,([A-Za-z0-9+/=]+)"/;
const PUBPATH_RE = /^module\.exports\s*=\s*__webpack_public_path__\s*\+\s*"([^"]+)";/;
const JSON_WRAP_RE = /^module\.exports\s*=\s*([\s\S]*?);?\s*\n+\/{4,}/;

function unwrapJson(content) {
  const m = content.match(JSON_WRAP_RE);
  if (!m) return null;
  let body = m[1].trim();
  if (body.endsWith(";")) body = body.slice(0, -1);
  try { return JSON.stringify(JSON.parse(body), null, 2); } catch { return null; }
}

const best = new Map();
const remoteAssets = new Set();
let total=0, rejectedLoader=0, assetsInline=0, assetsRemote=0, jsonRecovered=0;

function score(content, ext) {
  if (ASSET_EXT.has(ext)) return 5;
  if (ext === ".json") return 60;
  if (ext === ".vue") {
    if (/<template[\s>]/.test(content)) return 100;
    if (/component-normalizer/.test(content)) return -100;
    return /var render\s*=/.test(content) ? 10 : 20;
  }
  if (/component-normalizer/.test(content)) return -100;
  if (content.includes("// module id = ")) return -50;
  return 40;
}

function emit(rel, buf, kind) {
  const dest = join(OUT, rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, buf);
  if (!best.has(rel)) best.set(rel, { kind, bytes: buf.length, maps: 1 });
  else best.get(rel).maps++;
}

for (const f of readdirSync(MIRROR).filter(x => x.endsWith(".js.map"))) {
  let map; try { map = JSON.parse(readFileSync(join(MIRROR, f), "utf8")); } catch { continue; }
  const S = map.sources || [], C = map.sourcesContent || [];
  for (let i = 0; i < S.length; i++) {
    total++;
    const content = C[i]; if (content == null) continue;
    const rel = sanitize(S[i]); if (!rel) continue;
    const ext = extname(rel).toLowerCase();

    if (ASSET_EXT.has(ext)) {
      const inl = content.match(INLINE_RE);
      if (inl) {
        if (!best.has(rel) || best.get(rel).score < 50) {
          emit(rel, Buffer.from(inl[2], "base64"), "inline-base64");
          best.get(rel).score = 50;
        }
        assetsInline++; continue;
      }
      const pp = content.match(PUBPATH_RE);
      if (pp) { remoteAssets.add(pp[1]); assetsRemote++; }
      continue;
    }

    let payload = content, sc = score(content, ext);
    if (ext === ".json") {
      const un = unwrapJson(content);
      if (un != null) { payload = un; sc = 90; jsonRecovered++; }
      else continue;
    }
    if (sc < 0) { rejectedLoader++; continue; }
    const prev = best.get(rel);
    if (prev && prev.score >= sc) continue;
    emit(rel, Buffer.from(payload, "utf8"), "source");
    best.get(rel).score = sc;
  }
}

const idx = [...best.entries()].map(([rel,v])=>({path:rel,kind:v.kind,bytes:v.bytes,maps:v.maps})).sort((a,b)=>a.path.localeCompare(b.path));
writeFileSync(join(ROOT,"recovered-index.json"), JSON.stringify(idx,null,2));
writeFileSync(join(ROOT,"remote-assets.json"), JSON.stringify([...remoteAssets].sort(),null,2));
const src = idx.filter(f=>f.path.startsWith("src/"));
const byExt={}; for(const f of src){const e=extname(f.path).slice(1); byExt[e]=(byExt[e]||0)+1;}
console.log(`totalSources=${total} uniqueFiles=${best.size} rejectedLoader=${rejectedLoader}`);
console.log(`assetsInline=${assetsInline} assetsRemote=${assetsRemote} jsonRecovered=${jsonRecovered}`);
console.log(`src/ files=${src.length} KB=${Math.round(src.reduce((s,f)=>s+f.bytes,0)/1024)}`);
console.log("byExt:", JSON.stringify(byExt));
