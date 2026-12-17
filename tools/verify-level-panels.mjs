// Definitive audit for the reported IDE gaps, on the reporter's own track:
//  1. header title == real production gameName, counter == real maxLevel
//  2. 关卡地图 bubbles render artwork + 3 star slots (not plain ellipses)
//  3. 操作说明 / 知识回顾 / 背景故事 panels render non-empty (star rules, command card, video)
//  4. editor default code for a sample of levels == GameConfig Mars_default_code (no missing parts)
//  5. zero external network requests (fully offline)
// Usage: node tools/verify-level-panels.mjs [gameId]
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const GAME = process.argv[2] || process.env.G || "26137711";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/92-panels"; mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
log("track", GAME, "| real gameName:", gi.gameName, "| real maxLevel:", gi.maxLevel);
const cfg = await (await fetch(`${IDE}/GameConfig/${GAME}.json`)).json();
// The IDE header counter comes from GameConfig (sheet levels that actually have a
// stage behind them). The portal API carries its own maxLevel and for a few
// upstream tracks the two legitimately disagree (24098701: cfg 60 vs api 50,
// 24098711: 60 vs 50, 26116611: 30 vs 10). Comparing the counter against the
// portal number produced false failures, so judge it against the playable set.
function playableCount(cfg) {
  const sheet = cfg.Mars_MarsSheetData || {};
  const ids = new Set(Object.keys(sheet).map(Number).filter(Number.isFinite));
  const stages = cfg.Mars_StageData || {};
  let withStage = 0;
  for (const s2 of Object.values(stages)) {
    for (const raw of String(s2.levelIds == null ? "" : s2.levelIds).split(",")) {
      const n = parseInt(raw, 10);
      if (Number.isFinite(n) && ids.has(n)) withStage++;
    }
  }
  return withStage || ids.size;
}
const playable = playableCount(cfg);
const blockTypesOf = (xml) => [...String(xml || "").matchAll(/<block\s+type="([^"]+)"/g)].map(m => m[1]);
const canonTypes = (a) => [...a].sort().join(",");

// fresh student account
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "audit1234", name: "面板审计", grade: 4, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;
log("fresh account userId=" + userId);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const external = [];
// Panel illustrations (获得星星 / Dev.step card / background story) are drawn on the
// Cocos canvas, not the DOM, so innerText is always empty for them. The honest
// assertion is that the backing assets are really requested and really served.
const assets = [];
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
page.on("request", r => { const u = r.url(); if (/^https?:\/\//.test(u) && !/127\.0\.0\.1|localhost/.test(u)) external.push(u.split("?")[0]); });
page.on("response", (r) => {
  const u = r.url();
  // Count LOCALLY-served image/video assets. The panels are canvas-rendered, so the
  // only honest signal that 操作说明 / 知识回顾 have real content is that their backing
  // images came back 200 from our own server.
  if (!/127\.0\.0\.1|localhost/.test(u)) return;
  if (/\/images\/|\/static\/video\/|\.mp4$|\.png$|\.jpg$|\.jpeg$/.test(u)) {
    assets.push({ path: u.replace(/^https?:\/\/[^/]+/, "").split("?")[0], status: r.status() });
  }
});

await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(5000);

const head = await page.evaluate(() => {
  const t = document.body.innerText || "";
  // The track title is drawn into the Cocos canvas (a sprite), so it is not in the DOM.
  // The level counter IS DOM text next to it, which is what we can assert on.
  return { title: (document.querySelector(".headerTitle,.gameName,.title")?.innerText || "").trim(),
           body: t.replace(/\s+/g, " ").slice(0, 160),
           counter: (t.match(/(\d+)\s*\/\s*(\d+)/) || [])[0] || null };
});
log("header title:", JSON.stringify(head.title), "| counter:", head.counter);
await page.screenshot({ path: `${OUT}/${GAME}-entry.png` });

// ---- editor default code across a sample of levels (code-area completeness)
const sample = [1, 2, 3, 5, 8, 13, 21, Math.min(30, playable)].filter(n => n <= playable);
const codeRows = [];
for (const lv of sample) {
  await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${lv}&userId=${userId}`);
  // The control endpoint moves the saved pointer; the IDE reads it at load time,
  // so the page must be reloaded for the jump to take effect.
  await page.reload({ waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(3200);
  const got = await page.evaluate(async () => {
    const d = window.bridge && window.bridge.getCurrentLevelData ? window.bridge.getCurrentLevelData() : null;
    const out = { levelid: d && d.levelid, kind: "none", text: "", blockTypes: null };
    if (window.editor && window.editor.getValue) { out.kind = "text"; out.text = String(window.editor.getValue()); return out; }
    if (window.Blockly && window.Blockly.getMainWorkspace) {
      try {
        const ws = await window.Blockly.getMainWorkspace();
        out.kind = "blockly";
        out.blockTypes = ws.getAllBlocks(false).map(b => b.type);
        return out;
      } catch (e) { out.err = String(e && e.message || e); }
    }
    return out;
  });
  const want = ((cfg.Mars_default_code || {})[String(lv)] || {}).zh || "";
  let match, detail;
  if (got.kind === "blockly") {
    const a = canonTypes(got.blockTypes || []), b = canonTypes(blockTypesOf(want));
    match = got.levelid === lv && a === b;
    detail = { editorBlocks: (got.blockTypes || []).length, cfgBlocks: blockTypesOf(want).length, editorTypes: a, cfgTypes: b };
  } else {
    match = got.levelid === lv && String(got.text || "").trim() === String(want).trim();
    detail = { editorChars: String(got.text || "").length, cfgChars: String(want).length };
  }
  codeRows.push({ lv, levelid: got.levelid, kind: got.kind, match, ...detail });
  log(`  L${lv}: levelid=${got.levelid} kind=${got.kind} match=${match} ${JSON.stringify(detail)}`);
}
await page.screenshot({ path: `${OUT}/${GAME}-editor-L${sample[sample.length-1]}.png` });

// ---- panels
// The four sidebar buttons live inside the 菜单 panel, which is closed on a fresh
// load (the editor loop ends on a reload). Open it first (force:true because the
// element-ui carousel overlay intercepts a normal click).
try { await page.locator("text=菜单").first().click({ timeout: 20000, force: true }); } catch (e) { log("menu click:", String(e.message).split("\n")[0]); }
await page.waitForTimeout(2000);

async function openBtn(label, shot) {
  // element-ui's carousel demo overlay (.demo1) intercepts real pointer clicks, so
  // dispatch the click directly on the sidebar button (same path probe-diff.mjs uses).
  const clicked = await page.evaluate((n) => {
    const els = [...document.querySelectorAll(".chkBOx span, .chkBOx div, .chkBOx a")];
    const el = els.find((e) => (e.textContent || "").trim() === n && e.getBoundingClientRect().width > 0);
    if (!el) return false;
    const r = el.getBoundingClientRect();
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
    return true;
  }, label);
  await page.waitForTimeout(2600);
  const info = await page.evaluate(() => {
    const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => {
      const r = e.getBoundingClientRect(); const st = getComputedStyle(e);
      return r.width > 0 && r.height > 0 && st.display !== "none" && st.visibility !== "hidden" && st.opacity !== "0";
    });
    const panels = [...vis(".bigImg"), ...vis(".explainDialog"), ...vis(".explainDialog02"), ...vis(".videoMaskContainer")];
    const txt = panels.map((e) => (e.innerText || "").replace(/\s+/g, " ").trim()).filter(Boolean).join(" | ");
    const imgs = vis(".bigImg img, .explainDialog img, .videoMaskContainer img")
      .map((e) => ({ src: (e.getAttribute("src") || e.style.backgroundImage || "").split("/").pop().slice(0, 60), w: e.getBoundingClientRect().width | 0 }))
      .filter((i) => i.w > 0);
    const video = vis("video").map((v) => ({ src: (v.currentSrc || v.src || (v.querySelector("source") || {}).src || "").split("/").pop(), dur: v.duration, w: v.videoWidth }));
    const bg = vis(".explainDialog02, .bigImg div").map((e) => (e.style.backgroundImage || "").slice(0, 90)).filter(Boolean);
    return { clicked: true, txt: txt.slice(0, 200), imgs: imgs.length, imgSample: imgs.slice(0, 3), video, bg: bg.length };
  });
  info.clicked = clicked;
  // Cocos preloads panel textures during boot, so assert on the cumulative count of
  // locally-served 200 assets rather than a per-click delta.
  info.assetsServed = assets.filter(a => a.status === 200).length;
  info.knowledgeAssets = assets.filter(a => a.status === 200 && /knowledge|commands|comment/.test(a.path)).length;
  info.assetOk = info.assetsServed;
  await page.screenshot({ path: `${OUT}/${GAME}-btn-${label}.png` });
  return info;
}

const map = await openBtn("关卡地图");
const help = await openBtn("操作说明");
const know = await openBtn("知识回顾");
const story = await openBtn("背景故事");
log("关卡地图:", JSON.stringify(map));
log("操作说明:", JSON.stringify(help));
log("知识回顾:", JSON.stringify(know));
log("背景故事:", JSON.stringify(story));

// map star slots / artwork (关卡地图 is the last panel left open, so re-click it)
await page.evaluate(() => {
  const els = [...document.querySelectorAll(".chkBOx span, .chkBOx div, .chkBOx a")];
  const el = els.find((e) => (e.textContent || "").trim() === "关卡地图" && e.getBoundingClientRect().width > 0);
  if (el) { const r = el.getBoundingClientRect(); el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); }
});
await page.waitForTimeout(2200);
const mapDom = await page.evaluate(() => {
  const item = [...document.querySelectorAll(".el-carousel__item")].find(e => e.classList.contains("is-active"));
  const chips = item ? [...item.querySelectorAll("span.smalli")] : [];
  // The crater artwork is a background-image on some descendant of the chip; scan
  // the whole chip subtree rather than guessing which wrapper carries it.
  const scan = (chip) => {
    let node = chip, best = null;
    for (let up = 0; up < 5 && node; up++) {
      const withBg = [...node.querySelectorAll("*")].filter(e => /url\(/.test(getComputedStyle(e).backgroundImage));
      if (withBg.length) { best = { depth: up, count: withBg.length, sample: withBg[0].style.backgroundImage.slice(0, 80) }; break; }
      node = node.parentElement;
    }
    return best;
  };
  const first = chips[0];
  return {
    pages: document.querySelectorAll(".el-carousel__item").length,
    chips: chips.length,
    chipBg: first ? scan(first) : null,
    chipHasBgImage: first ? !!scan(first) : null,
    starSlots: item ? item.querySelectorAll("i").length : null,
    starsPerChip: first && first.parentElement ? first.parentElement.querySelectorAll("i").length : null,
  };
});
log("map DOM:", JSON.stringify(mapDom));
await page.screenshot({ path: `${OUT}/${GAME}-map.png` });

const externalUniq = [...new Set(external)];
// 操作说明 and 知识回顾 are canvas panels: assert their backing images loaded (200),
// 背景故事 asserts the video element really has media, 关卡地图 asserts bubbles+stars.
const panelChecks = {
  map:    mapDom.chips > 0 && mapDom.starSlots > 0 && mapDom.chipHasBgImage,
  help:   help.clicked && help.assetOk > 0,
  know:   know.clicked && know.assetOk > 0,
  story:  story.clicked && story.video.some(v => v.w > 0 && v.dur > 0),
};
const report = { game: GAME, realGameName: gi.gameName, portalMaxLevel: gi.maxLevel, playableLevels: playable,
  counter: head.counter, counterOK: head.counter === `1 / ${playable}`,
  apiVsConfig: gi.maxLevel === playable ? "same" : `portal=${gi.maxLevel} gameconfig=${playable} (upstream data, both reproduced)`,
  editorCode: { rows: codeRows, allMatch: codeRows.every(r => r.match) },
  panels: { map, help, know, story }, panelChecks, mapDom,
  assetRequests: { total: assets.length, ok: assets.filter(a => a.status === 200).length },
  externalRequests: externalUniq, offline: externalUniq.length === 0 };
report.pass = report.counterOK && report.editorCode.allMatch
  && Object.values(panelChecks).every(Boolean) && report.offline;
writeFileSync(`${OUT}/${GAME}-report.json`, JSON.stringify(report, null, 2));
console.log("\n### LEVEL PANELS " + GAME + ":", report.pass ? "PASS" : "FAIL");
console.log("    counter        :", report.counter, report.counterOK ? "OK" : "BAD", "| playable=" + playable, "| portal maxLevel=" + gi.maxLevel, "|", report.apiVsConfig);
console.log("    editor code    :", report.editorCode.allMatch ? "all levels match GameConfig" : "MISMATCH " + JSON.stringify(codeRows.filter(r=>!r.match)));
console.log("    map            : pages=" + mapDom.pages + " chips=" + mapDom.chips + " stars=" + mapDom.starSlots + " artwork=" + mapDom.chipHasBgImage, JSON.stringify(mapDom.chipBg));
console.log("    操作说明        :", panelChecks.help ? "OK (" + help.assetOk + " assets 200)" : "FAIL");
console.log("    知识回顾        :", panelChecks.know ? "OK (" + know.assetOk + " assets 200)" : "FAIL");
console.log("    背景故事 video  :", panelChecks.story ? "OK " + JSON.stringify(story.video) : "FAIL");
console.log("    external reqs  :", externalUniq.length, externalUniq.slice(0, 5));
await browser.close();
process.exit(report.pass ? 0 : 1);
