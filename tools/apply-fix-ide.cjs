// Patch 1 (app/ide.js):
//   a) serveIdeStatic returns an honest 404 for missing ASSETS instead of the index.html shell,
//      which is what made every missing dialog/panel image render as a transparent box.
//   b) the served index.html gets window.__ICODE_PORTAL__ (host-aware) and the local UI theme.
//   c) the served build bundle gets getHomePage() pointed at the local portal so 退出
//      returns to the practice home instead of the IDE origin's blank /:cid/:data route.
const fs = require("node:fs");
const p = "app/ide.js";
let s = fs.readFileSync(p, "utf8");
const before = s;

// ---------------------------------------------------------------- (a) honest 404
const oldStatic = `  if (fs.existsSync(target) && fs.statSync(target).isFile()) return serveFile(res, target);
  // The IDE boots from a directory URL; unknown in-app routes fall back to the
  // shell so a deep link such as /ide/?mode=1 works.
  const shell = path.join(IDE_ROOT, "index.html");`;
const newStatic = `  if (fs.existsSync(target) && fs.statSync(target).isFile()) {
    if (isIdeShell(rel)) return serveIdeShell(req, res, target);
    if (isIdeBundle(rel)) return serveIdeBundle(req, res, target);
    return serveFile(res, target);
  }
  // A request that names a file (has an extension) is an ASSET, not an in-app route.
  // Answering it with index.html/200 makes the browser silently fail to decode the
  // image and every such panel renders as an invisible transparent box, so a genuine
  // 404 is the honest answer. Extension-less paths are vue-router routes and still
  // fall back to the shell (the IDE boots from a directory URL).
  if (/\\.[A-Za-z0-9]{2,5}$/.test(rel)) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" });
    return res.end("asset not mirrored: " + rel);
  }
  // The IDE boots from a directory URL; unknown in-app routes fall back to the
  // shell so a deep link such as /ide/?mode=1 works.
  const shell = path.join(IDE_ROOT, "index.html");`;
if (!s.includes(oldStatic)) throw new Error("anchor (a) not found");
s = s.replace(oldStatic, newStatic);

// ---------------------------------------------------------------- helpers + theme
const anchor = `function serveGameConfig(res, gameId) {`;
const helpers = `// The IDE's own index.html is augmented on the way out (never on disk) with the
// local portal origin plus the local UI theme; the Vue bundle is augmented with a
// getHomePage() that returns that portal. Both are response rewrites only.
const IDE_SHELL = "index.html";
const IDE_BUNDLE = "build.c59ff474.js";
function isIdeShell(rel) { return path.basename(rel) === IDE_SHELL; }
function isIdeBundle(rel) { return path.basename(rel) === IDE_BUNDLE; }

// Portal origin for the *requesting* host, so a LAN student on 192.168.x.x is sent back
// to 192.168.x.x:8080 and not to 127.0.0.1. Falls back to the configured port.
function portalOriginFor(req) {
  const cfg = CONFIG;
  const port = Number((cfg && cfg.port) || 8080);
  const host = String((req && req.headers && req.headers.host) || "").split(":")[0];
  const proto = String((req && req.headers && (req.headers["x-forwarded-proto"] || "http"))).split(",")[0].trim();
  const hostname = host || "127.0.0.1";
  return proto + "://" + hostname + ":" + port;
}

// Production getHomePage() rebuilds a *remote* contest host from window.location.origin
// (leading-subdomain swap). On the replica origin that collapses back to the IDE's own
// origin, so 退出 navigated to http://<host>:8081/<channel>/userIndex, which the IDE's
// history-mode router matches with "/:cid/:data" and renders as an empty view: a blank
// white page. Point it at the local practice portal instead.
const OLD_GET_HOME = '{key:"getHomePage",value:function(){var e=window.bridge.getCurrentChannel();return"gd"==e?"https://gd.icode.org.cn/userIndex":"icode"==e||"tourist"==e?A.a("ide","home"):e?A.a("ide","c")+"/"+e+"/userIndex":A.a("ide","home")}}';
const NEW_GET_HOME = '{key:"getHomePage",value:function(){var e=window.__ICODE_PORTAL__;if(e)return e+"/portal";var t=location.protocol+"//"+location.hostname+":"+(location.port==="8081"?"8080":location.port);return t+"/portal"}}';

const IDE_SHELL_HEAD =
  '<script>window.__ICODE_PORTAL__ = PORTAL_ORIGIN;</script>\\n' +
  '<link rel="stylesheet" href="/static/local-ui.css?v=1">\\n';

function serveIdeShell(req, res, filePath) {
  const origin = portalOriginFor(req);
  let html = fs.readFileSync(filePath, "utf8");
  const boot = IDE_SHELL_HEAD.replace("PORTAL_ORIGIN", JSON.stringify(origin));
  if (html.includes("</head>")) html = html.replace("</head>", boot + "</head>");
  else html = boot + html;
  res.writeHead(200, {
    "Content-Type": MIME[".html"],
    "Content-Length": Buffer.byteLength(html),
    "Cache-Control": "no-cache",
  });
  res.end(html);
}

const BUNDLE_CACHE = new Map();
function serveIdeBundle(req, res, filePath) {
  let buf = BUNDLE_CACHE.get(filePath);
  if (!buf) {
    const text = fs.readFileSync(filePath, "utf8");
    if (!text.includes(OLD_GET_HOME)) {
      console.warn("  [ide-local] getHomePage anchor not found in " + path.basename(filePath) + "; exit link left unchanged");
    }
    buf = Buffer.from(text.split(OLD_GET_HOME).join(NEW_GET_HOME), "utf8");
    BUNDLE_CACHE.set(filePath, buf);
    console.log("  [ide-local] " + path.basename(filePath) + ": exit/return links -> local practice portal");
  }
  res.writeHead(200, { "Content-Type": MIME[".js"], "Content-Length": buf.length, "Cache-Control": "no-cache" });
  res.end(buf);
}

function serveGameConfig(res, gameId) {`;
if (!s.includes(anchor)) throw new Error("anchor (helpers) not found");
s = s.replace(anchor, helpers);

// CONFIG needs to be readable from this module for the portal port.
const cfgAnchor = `const SUBMIT_AES_KEY = "9a12100b0457ca48db65c9257a760b9c";`;
if (!s.includes(cfgAnchor)) throw new Error("anchor (cfg) not found");
s = s.replace(cfgAnchor, cfgAnchor + `\nconst CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, "config.json"), "utf8"));`);

if (s === before) throw new Error("no change");
fs.writeFileSync(p, s);
console.log("app/ide.js patched");
