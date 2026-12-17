import { readFileSync, writeFileSync } from "node:fs";
const p = "D:/kaifa_stu/icode/app/start.js";
let s = readFileSync(p, "utf8");
const before = s;

// 1) require the IDE module
s = s.replace(
  'const CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));',
  'const ideMirror = require("./ide");\nconst CONFIG = JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));'
);

// 2) serve the mirrored IDE + its GameConfig payloads
s = s.replace(
  '  // The 120-level practice page (served as a real file, not the SPA shell).',
  `  // Real IDE mirror. The production bundle jumps to //ide.icode.org.cn for the actual exercise
  // environment; app/ide.js serves a byte-identical local mirror plus the per-track GameConfig
  // payloads (120 levels each) that the Cocos loader requests relative to the page.
  if (pathname === "/ide" || pathname.startsWith("/ide/")) {
    const rest = pathname.slice("/ide".length);
    const gc = rest.match(/^\\/GameConfig\\/(\\d+)\\.json$/i);
    if (gc) return ideMirror.serveGameConfig(res, gc[1]);
    return ideMirror.serveIdeStatic(req, res, rest);
  }

  // The 120-level practice page (served as a real file, not the SPA shell).`
);

// 3) launch redirect: exercise IDE instead of the synthetic practice page
s = s.replace(
  'buf = Buffer.from(hits ? text.split("//ide.icode.org.cn?").join("/practice.html?") : text, "utf8");',
  'buf = Buffer.from(hits ? text.split("//ide.icode.org.cn?").join("/ide/?") : text, "utf8");'
);
s = s.replace(
  'if (hits) console.log("  [ide-rewrite] " + path.basename(filePath) + ": " + hits + " launch URL(s) -> local /practice.html");',
  'if (hits) console.log("  [ide-rewrite] " + path.basename(filePath) + ": " + hits + " launch URL(s) -> local /ide/");'
);
s = s.replace(
  `  'location.replace("/practice.html?highLevel=1&mode="+encodeURIComponent(q.get("mode"))+'+`,
  `  'location.replace("/ide/?highLevel=1&mode="+encodeURIComponent(q.get("mode"))+'+`
);

// 4) ide-host shim answers with the mirrored IDE shell
s = s.replace(
  `    res.writeHead(200, { "Content-Type": MIME[".html"], "Content-Length": Buffer.byteLength(PRACTICE_HTML) });
    return res.end(PRACTICE_HTML);
  }

  // CORS-free same-origin API`,
  `    if (/^(GameConfig|static|images|res)/i.test(pathname.replace(/^\\/+/, "")) || /\\.[a-z0-9]{2,5}$/i.test(pathname)) {
      const gc = pathname.match(/^\\/GameConfig\\/(\\d+)\\.json$/i);
      if (gc) return ideMirror.serveGameConfig(res, gc[1]);
      return ideMirror.serveIdeStatic(req, res, pathname);
    }
    return ideMirror.serveIdeStatic(req, res, "/index.html");
  }

  // CORS-free same-origin API`
);

// 5) route IDE-only endpoints before the SPA switch
s = s.replace(
  `    const params = { ...Object.fromEntries(url.searchParams), ...body };
    try {
      const result = await handleApi(req, res, url, params, body);`,
  `    const params = { ...Object.fromEntries(url.searchParams), ...body };
    try {
      const ideResult = ideMirror.handleIdeApi(req, res, url.pathname.replace(/^\\/+/, ""), params, body, {
        db: DB, currentUser,
      });
      if (ideResult) {
        const idePayload = ideResult && Object.prototype.hasOwnProperty.call(ideResult, "raw")
          ? JSON.stringify(ideResult.raw)
          : JSON.stringify(ideResult);
        res.writeHead(200, { "Content-Type": MIME[".json"], "Content-Length": Buffer.byteLength(idePayload) });
        return res.end(idePayload);
      }
      const result = await handleApi(req, res, url, params, body);`
);

// 6) API prefix list must cover the IDE endpoints too
s = s.replace(
  'const isApi = /^(foo|event|game|user|rank|mobile|sms|israel|practice)\\//.test(pathname.replace(/^\\/+/, ""));',
  'const isApi = /^(foo|event|game|user|rank|mobile|sms|israel|practice|checkPointer)\\//.test(pathname.replace(/^\\/+/, ""));'
);
s = s.replace(
  'if (isIdeHost && !/^(foo|event|game|user|rank|mobile|sms|israel|practice|data)\\//.test(pathname.replace(/^\\/+/, "")) && !looksLikeAsset) {',
  'if (isIdeHost && !/^(foo|event|game|user|rank|mobile|sms|israel|practice|data|checkPointer)\\//.test(pathname.replace(/^\\/+/, "")) && !looksLikeAsset) {'
);

if (s === before) throw new Error("no replacements applied");
writeFileSync(p, s);
console.log("patched start.js");
