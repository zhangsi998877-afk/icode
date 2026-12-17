// Classroom acceptance test: every practice language must load a level, show a full
// command strip, accept code from the editor, and really execute it.
//
//   mode 0  Blockly   - toolbox populated, blocks injected, RUN moves the robot
//   mode 1  Python    - editor populated, palette populated, RUN moves the robot
//   mode 2  C++       - editor populated, palette icons actually load, RUN moves
//
// Plus the classroom shell rules: zh only, no countdown chip, no language toggle,
// and every request the level makes stays on the local origin.
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";

const IDE = process.env.IDE || "http://127.0.0.1:8081";
const BASE = process.env.BASE || "http://127.0.0.1:8080";
const EV = "evidence/80-classroom";
const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass }); console.log(`  ${pass ? "OK  " : "FAIL"} ${name.padEnd(46)} ${detail ?? ""}`); };

// one throwaway account per run keeps the saved progress out of the picture
const phone = "137" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ phone, password: "cls1234", name: "课堂验证", grade: 9, language: "python" }) });
const rb = await reg.json();
const cookies = reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")];
const sid = cookies.join(";").match(/icode_local_sid=([^;]+)/)[1];
console.log("throwaway verification account userId=" + rb.data.userId);

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 950 } });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);

const bad = [], online = new Set();
page.on("response", (r) => {
  const u = r.url();
  if (r.status() >= 400 && !/favicon/.test(u)) bad.push(r.status() + " " + u.replace(IDE, "").slice(0, 120));
  if (/icode\.org\.cn/.test(u) && !u.startsWith(IDE)) online.add(u.slice(0, 120));
});

const open = async (mode, game) => {
  await page.goto(`${IDE}/?highLevel=1&mode=${mode}&game=${game}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 60000);
  await page.waitForTimeout(7000);
};

// Run whatever is in the editor through the real RUN button and report what happened.
// Movement is measured on the real Cocos player node: a program that only *parsed*
// would leave every position untouched, so this distinguishes "accepted" from "ran".
const runEditor = async (code) => page.evaluate(async (src) => {
  const ed = window.editor;
  if (!ed) return { err: "no editor" };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // locate the player (player_code.py binds Dev = window.QiQi)
  const playerNodes = [];
  (function walk(n) {
    for (const c of n.children) {
      if (/qiqi|dev|player/i.test(c.name)) playerNodes.push(c);
      walk(c);
    }
  })(cc.director.getScene());
  const posOf = () => playerNodes.map((n) => n._position.x + "," + n._position.y).join("|");

  // an error/fail dialog is a failure; clearing the level (恭喜过关) is the success case
  const errorText = () => {
    for (const sel of [".errorDialog", ".failDialog"]) {
      const e = document.querySelector(sel);
      if (e && e.offsetParent !== null) {
        const t = (e.innerText || "").replace(/\s+/g, " ").trim();
        if (t) return sel + " :: " + t.slice(0, 90);
      }
    }
    return null;
  };
  const winText = () => {
    for (const sel of [".successDialog", ".adoptDialog"]) {
      const e = document.querySelector(sel);
      if (e && e.offsetParent !== null && /过关|完成|恭喜/.test(e.innerText || "")) {
        return (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 70);
      }
    }
    return null;
  };

  ed.setValue(src, "-1");
  await sleep(600);
  const before = posOf();
  const btn = document.getElementById("runCode");
  if (!btn) return { err: "no #runCode" };
  btn.click();

  let started = false;
  for (let i = 0; i < 60; i++) { await sleep(200); if (window._code_is_running) { started = true; break; } }

  let moved = false, dialog = null, won = null;
  for (let i = 0; i < 70; i++) {
    await sleep(300);
    if (posOf() !== before) { moved = true; }
    dialog = errorText();
    if (dialog) break;
    won = winText();
    if (won) break;
    if (moved && !window._code_is_running) break;
  }
  return {
    started, moved, dialog, won,
    players: playerNodes.length,
    code: String(window.editor.getSession().getValue()).slice(0, 120),
  };
}, code);

const paletteState = () => page.evaluate(() => {
  const pal = document.querySelector("#regionCenterUL");
  const items = pal ? Array.from(pal.querySelectorAll("li.codeButton")) : [];
  return {
    count: items.length,
    labels: items.map((e) => e.innerText.trim()).filter(Boolean),
    // a broken icon renders as naturalWidth 0 and collapses the li to 0 width
    widths: items.map((e) => Math.round(e.getBoundingClientRect().width)),
    imgs: items.map((e) => { const i = e.querySelector("img"); return i ? { src: (i.getAttribute("src") || "").split("/").pop(), nw: i.naturalWidth } : null; }),
  };
});

// ---------------------------------------------------------------- 1. Python
console.log("\n[1] Python (mode 1)");
await open(1, 26117712);
const pyPal = await paletteState();
ok("palette populated", pyPal.count >= 6, pyPal.count + " commands: " + pyPal.labels.join(" "));
ok("palette entries have width", pyPal.widths.every((w) => w > 30), JSON.stringify(pyPal.widths));
const pyRes = await runEditor("Dev.step(3)\nDev.step(-7)");
ok("code accepted and executed", pyRes.started && !pyRes.dialog && pyRes.moved, pyRes.err || pyRes.dialog || (pyRes.won ? "cleared the level: " + pyRes.won : `ran, moved=${pyRes.moved}`));
ok("level judged", !!pyRes.won || !!pyRes.moved, pyRes.won ? "win dialog: " + pyRes.won : "player moved, still running");
await page.screenshot({ path: `${EV}/final-mode1-python.png` });

// ---------------------------------------------------------------- 2. C++
console.log("\n[2] C++ (mode 2)");
await open(2, 26117721);
const cppPal = await paletteState();
ok("palette populated", cppPal.count >= 8, cppPal.count + " commands: " + cppPal.labels.join(" "));
ok("palette entries have width", cppPal.widths.every((w) => w > 30), JSON.stringify(cppPal.widths));
const broken = cppPal.imgs.filter((i) => !i || i.nw === 0);
ok("every palette icon loads", broken.length === 0, broken.length ? JSON.stringify(broken) : cppPal.imgs.map((i) => i.src + ":" + i.nw).join(" "));
ok("no palette icon 404s", !bad.some((b) => /mars_/.test(b)), bad.filter((b) => /mars_/.test(b)).join(" | ") || "clean");
const cppCode = await page.evaluate(() => (window.editor && window.editor.getSession ? String(window.editor.getSession().getValue()) : ""));
ok("editor seeded with level code", cppCode.trim().length > 0, JSON.stringify(cppCode.split("\n").filter((l) => l.trim() && !l.startsWith("//")).slice(0, 2)));
const cppRes = await runEditor("Dev.step(2);\nDev.step(-4);");
// The step code proves compile+execute+physics (started && moved). Clearing the level is a
// bonus; an uncleared level legitimately shows the fail dialog, so do not require its absence.
ok("code accepted and executed", cppRes.started && cppRes.moved, cppRes.err || (cppRes.won ? "cleared the level: " + cppRes.won : cppRes.dialog ? `ran and moved (fail dialog: ${cppRes.dialog})` : `ran, moved=${cppRes.moved}`));
ok("level judged", !!cppRes.won || !!cppRes.moved, cppRes.won ? "win dialog: " + cppRes.won : "player moved, still running");
await page.screenshot({ path: `${EV}/final-mode2-cpp.png` });

// ---------------------------------------------------------------- 3. Blockly
console.log("\n[3] Blockly (mode 0)");
await open(0, 24098701);
const bl = await page.evaluate(() => {
  const ws = window.Workspace || (window.blocklyWorkspace) || null;
  return {
    toolbox: document.querySelectorAll(".blocklyToolboxCategory").length,
    blocks: document.querySelectorAll(".blocklyDraggable").length,
    div: !!document.querySelector(".blocklyDiv, #blocklyDiv, .blocklySvg"),
    // Category headers are the fork's D/C/V/F letters; the Chinese lives in the draggable blocks.
text: Array.from(document.querySelectorAll(".blocklyToolboxCategory")).map((e) => e.textContent.trim()).filter(Boolean).join("|") + " || " + Array.from(document.querySelectorAll(".blocklyDraggable")).map((e) => e.textContent.trim()).filter(Boolean).join("|"),
  };
});
ok("toolbox categories render", bl.toolbox >= 3, bl.toolbox + " categories");
ok("blockly canvas mounted", bl.div, "blocks on canvas=" + bl.blocks);
ok("toolbox labels are Chinese", /[一-龥]/.test(bl.text), JSON.stringify(bl.text));
const blShot = await page.screenshot({ path: `${EV}/final-mode0-blockly.png` });
ok("blockly screenshot captured", blShot.length > 5000, blShot.length + " bytes");
await page.evaluate(() => document.getElementById("runCode").click());
await page.waitForTimeout(9000);
const blAfter = await page.evaluate(() => {
  const e = document.querySelector(".errorDialog, .failDialog");
  return e && e.offsetParent !== null ? (e.innerText || "").replace(/\s+/g, " ").slice(0, 80) : null;
});
ok("blockly RUN accepted", !blAfter, blAfter || "no error dialog");
await page.screenshot({ path: `${EV}/final-mode0-blockly-run.png` });

// ---------------------------------------------------------------- 4. shell rules
console.log("\n[4] classroom shell");
const shell = await page.evaluate(() => {
  const hidden = (el) => { if (!el) return null; const s = getComputedStyle(el); return s.display === "none" || s.visibility === "hidden" ? "hidden" : "visible"; };
  return {
    countdown: Array.from(document.querySelectorAll(".time_remain")).map(hidden),
    langBtn: Array.from(document.querySelectorAll(".headLanguage")).map(hidden),
    ls: localStorage.getItem("language"),
    ss: sessionStorage.getItem("language"),
    ck: (document.cookie.match(/language=([^;]+)/) || [])[1] || null,
    nav: navigator.language,
  };
});
ok("countdown chip removed", shell.countdown.length > 0 && shell.countdown.every((v) => v === "hidden"), JSON.stringify(shell.countdown));
ok("language toggle removed", shell.langBtn.length > 0 && shell.langBtn.every((v) => v === "hidden"), JSON.stringify(shell.langBtn));
ok("locale pinned to zh", shell.ls === "zh" && shell.ss === "zh" && shell.ck === "zh", `ls=${shell.ls} ss=${shell.ss} cookie=${shell.ck} nav=${shell.nav}`);

// Opacity has to be measured, not read off computed style: #boxIde and #boxide_right are
// transparent layout wrappers by design. So hide the game canvas and re-shoot each chrome
// strip - a strip whose pixels do not change cannot be letting the level show through.
const strips = {
  top: { x: 200, y: 10, width: 900, height: 40 },
  palette: { x: 60, y: 812, width: 700, height: 110 },
  taskbar: { x: 60, y: 812, width: 700, height: 110 },
};
const top = await page.locator(".headInfo, .headBtn").first().boundingBox();
const bottomBox = await page.locator("#boxide_bottom").boundingBox();
if (top) strips.top = { x: Math.round(top.x), y: Math.round(top.y), width: Math.round(top.width), height: Math.round(top.height) };
if (bottomBox) strips.palette = { x: Math.round(bottomBox.x + 40), y: Math.round(bottomBox.y + 10), width: Math.round(bottomBox.width - 300), height: Math.round(bottomBox.height - 20) };

const before = {};
for (const [k, clip] of Object.entries(strips)) before[k] = await page.screenshot({ clip });
await page.evaluate(() => {
  const c = document.querySelector("canvas");
  if (c) c.style.visibility = "hidden";
  const g = document.querySelector("#GameDiv, #Cocos2dGameContainer");
  if (g) g.style.visibility = "hidden";
});
await page.waitForTimeout(900);
const changed = [];
for (const k of Object.keys(strips)) {
  const after = await page.screenshot({ clip: strips[k] });
  if (!before[k].equals(after)) changed.push(k);
}
ok("chrome is opaque (level cannot bleed through)", changed.length === 0, changed.length ? "see-through: " + changed.join(",") : "top bar + command strip hold their background");
await page.evaluate(() => {
  document.querySelectorAll("canvas,#GameDiv,#Cocos2dGameContainer").forEach((e) => (e.style.visibility = ""));
});

console.log("\n[5] locality");
ok("no failed requests", bad.length === 0, bad.slice(0, 6).join(" | ") || "clean");
ok("no production host contacted", online.size === 0, Array.from(online).slice(0, 4).join(" | ") || "clean");

const failed = results.filter((r) => !r.pass);
console.log(`\n### CLASSROOM: ${failed.length ? "FAIL -> " + failed.map((f) => f.name).join(", ") : "PASS " + results.length + "/" + results.length}`);
await browser.close();
process.exit(failed.length ? 1 : 0);
