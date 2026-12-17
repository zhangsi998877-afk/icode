// Shared browser harness for capturing the real ICode IDE.
import { chromium } from "playwright-core";

export const IDE_IP = "111.48.71.70";
export const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";

// The IDE embeds a devtools-detect guard. Its Performance detector (type 6)
// times `console.table(bigArray)` against `console.log(bigArray)` and fires if
// printing is >10x reading. Under CDP the console transport dominates both, and
// its FuncToString detector (type 4) counts toString() calls made by the
// console formatter. Both are defeated by making console output essentially
// free: keep a bounded in-page buffer that never serialises payloads.
// The library captures window.console.log/table/clear at module-init time, so
// this stub must be installed before any page script runs (addInitScript).
export const CONSOLE_BUFFER_INIT = `
(() => {
  const buf = [];
  window.__logbuf = buf;
  const shape = (x) => {
    const t = typeof x;
    if (t === "string") return x.length > 200 ? x.slice(0, 200) + "..." : x;
    if (x === null) return "null";
    if (x === undefined) return "undefined";
    if (t === "number" || t === "boolean") return String(x);
    if (Array.isArray(x)) return "[Array(" + x.length + ")]";
    if (t === "function") return "[Function]";
    try { return "[" + (x.constructor && x.constructor.name || "Object") + "]"; } catch (e) { return "[Object]"; }
  };
  const rec = (...a) => {
    if (buf.length > 3000) return;
    let s = "";
    for (let i = 0; i < a.length; i++) { if (i) s += " "; s += shape(a[i]); }
    buf.push(s.slice(0, 400));
  };
  for (const m of ["log","table","debug","info","warn","error","dir","dirxml","trace"]) console[m] = rec;
  console.clear = () => {};
  console.group = console.groupCollapsed = console.groupEnd = () => {};
  console.time = console.timeEnd = console.count = console.assert = () => {};
  try { console.Console = console; } catch (e) {}
})();
`;

export async function launchIdeBrowser(opts = {}) {
  return chromium.launch({
    executablePath: CHROME,
    headless: opts.headless === true,
    ignoreHTTPSErrors: true,
    args: [
      `--host-resolver-rules=MAP ide.icode.org.cn ${IDE_IP}`,
      "--ignore-certificate-errors",
      "--no-sandbox",
      "--disable-blink-features=AutomationControlled",
      "--window-size=1680,1000",
      "--window-position=0,0",
      "--autoplay-policy=no-user-gesture-required",
    ],
    ignoreDefaultArgs: ["--enable-automation"],
  });
}

// service.icode.org.cn is regularly slower than the SPA's 10s axios timeout.
// Replaying through route.fetch() keeps the browser cookie jar (so the session
// stays real) while removing transport flakiness.
export async function installRetryRoute(ctx, { tries = 5, onRetry } = {}) {
  await ctx.route("**://service.icode.org.cn/**", async (route) => {
    for (let i = 1; i <= tries; i++) {
      try {
        const resp = await route.fetch({ timeout: 60000 });
        if (resp.status() >= 500) throw new Error("http " + resp.status());
        return await route.fulfill({ response: resp });
      } catch (err) {
        onRetry?.(i, route.request().url(), err.message);
        await new Promise((r) => setTimeout(r, 700));
      }
    }
    return route.fulfill({ status: 502, body: "upstream retry exhausted", contentType: "text/plain" });
  });
}

export async function newIdePage(ctx, opts = {}) {
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  const page = await ctx.newPage();
  page.setDefaultTimeout(opts.timeout ?? 180000);
  return page;
}

// The IDE paints its level view into a Cocos canvas; innerText alone can look
// populated before the first frame is actually drawn.
export async function waitForLevelRendered(page, timeout = 90000) {
  return page.waitForFunction(() => {
    if (location.href === "about:blank") return false;
    const canvas = document.querySelector("canvas");
    if (!canvas || canvas.width < 200) return false;
    const text = document.body.innerText || "";
    return /\d+\s*\/\s*\d+/.test(text) || text.includes("关");
  }, { timeout }).then(() => true).catch(() => false);
}

// The editor (Monaco) is created by the IDE bundle after the level view is
// painted. On a cold start - a freshly unpacked deployment whose Cocos engine
// and IDE bundle are read from disk for the first time - that can take a
// while. Typing into the editor before it exists throws "Cannot read
// properties of undefined", which looks like a product bug but is only a
// race in the check. Wait for it instead.
export async function waitForEditor(page, timeout = 90000) {
  const ok = await page.waitForFunction(() => {
    try { return !!(window.editor && window.editor.session && window.editor.session.getDocument); }
    catch (e) { return false; }
  }, { timeout }).then(() => true).catch(() => false);
  if (!ok) throw new Error("the IDE editor did not become ready within " + timeout + "ms");
  return true;
}
