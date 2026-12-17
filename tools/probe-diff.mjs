import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import crypto from "node:crypto";

const MODE = process.env.MODE || "local";
const GAME = process.env.G || "26137711";
const CH = process.env.CH || "2026_global";
const LANG = process.env.LANGMODE || "1";
const OUT = `evidence/90-diff/${MODE}-${GAME}.json`;
mkdirSync("evidence/90-diff", { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const base = MODE === "online" ? "https://ide.icode.org.cn" : "http://127.0.0.1:8081";
const rep = { mode: MODE, game: GAME, channel: CH };

const browser = await launchIdeBrowser({ headless: true });
try {
  const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
  await ctx.addInitScript(CONSOLE_BUFFER_INIT);
  if (MODE === "online") {
    const md5 = (v) => crypto.createHash("md5").update(v).digest("hex");
    const r = await fetch("https://service.icode.org.cn/user/userLogin", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", Origin: "https://c.icode.org.cn" },
      body: new URLSearchParams({ email: process.env.ICODE_ACCT, password: md5(process.env.ICODE_PW) }).toString(),
    });
    log("online login:", r.status, (await r.text()).slice(0, 120));
    const lines = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get("set-cookie")];
    const jar = [];
    for (const line of lines) {
      if (!line) continue;
      const first = line.split(";")[0];
      const i = first.indexOf("=");
      if (i < 1) continue;
      const name = first.slice(0, i).trim(), value = first.slice(i + 1).trim();
      if (!value) continue;
      jar.push({ name, value, domain: ".icode.org.cn", path: "/", secure: true, sameSite: "None" });
    }
    if (jar.length) await ctx.addCookies(jar);
    log("cookies set:", jar.map((c) => c.name + "=" + c.value.slice(0, 12)).join(" | "));
  }

  const page = await newIdePage(ctx);
  page.setDefaultTimeout(150000);
  const reqs = [];
  page.on("response", async (res) => {
    const u = res.url();
    if (/api|\.json|GameConfig/.test(u) && !/static\/images|\.png|\.jpg|\.mp3|\.css|\.svg/.test(u)) {
      let body = ""; try { body = (await res.text()).slice(0, 500); } catch {}
      reqs.push({ u: u.slice(0, 170), s: res.status(), body });
    }
  });

  await page.goto(`${base}/?highLevel=1&mode=${LANG}&game=${GAME}&channel=${CH}`, { waitUntil: "domcontentloaded" });
  await waitForLevelRendered(page, 120000);
  await page.waitForTimeout(7000);

  rep.head = await page.evaluate(() => {
    const hb = document.querySelector(".headBox");
    return { text: hb ? hb.innerText.replace(/\s+/g, " ").trim() : null, title: document.title,
      levelInfo: (document.querySelector(".levelInfo") || {}).textContent,
      stageInfo: [...document.querySelectorAll(".stageInfo")].map((s) => s.textContent.trim()) };
  });
  rep.bridge = await page.evaluate(() => {
    const r = {}; const t = (k, f) => { try { r[k] = f(); } catch (e) { r[k + "_err"] = String(e).slice(0, 140); } };
    t("totalLevel", () => window.bridge.getTotalLevel(0));
    t("curLevel", () => window.bridge.getCurrentLevelData().levelid);
    t("courseListLen", () => (window.bridge.getCourseList(0) || []).length);
    t("courseList", () => (window.bridge.getCourseList(0) || []).map((x) => ({ image: x.image, key: x.key, level: x.level })).slice(0, 8));
    t("storyListLen", () => (window.bridge.getStoryIntroList(0) || []).length);
    t("hasGetCommandData", () => typeof window.bridge.getCommandData);
    t("getHelpImageData", () => (window.bridge.getHelpImageData ? window.bridge.getHelpImageData() : null));
    return r;
  });
  rep.editor = await page.evaluate(() => {
    try {
      const ed = window.editor; if (!ed) return { err: "no editor" };
      const v = ed.getValue ? ed.getValue() : null;
      return { value: typeof v === "string" ? v.slice(0, 2000) : String(v).slice(0, 500), len: typeof v === "string" ? v.length : -1 };
    } catch (e) { return { err: String(e).slice(0, 200) }; }
  });
  rep.dialogs = await page.evaluate(() => {
    const out = [];
    for (const sel of [".codeIndexDialogMask", ".dialogParent", ".dialogMask", ".videoMaskContainer", ".explainDialog", ".bigImg"]) {
      for (const e of document.querySelectorAll(sel)) {
        const r = e.getBoundingClientRect(); const st = getComputedStyle(e);
        if (r.width > 0 && r.height > 0 && st.display !== "none" && st.visibility !== "hidden") {
          out.push({ sel, text: (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 500),
            imgs: [...e.querySelectorAll("img")].map((x) => (x.getAttribute("src") || "").slice(0, 110)).slice(0, 10),
            videos: [...e.querySelectorAll("video")].map((x) => ({ src: (x.getAttribute("src") || (x.querySelector("source") || {}).src || "").slice(0, 110) })) });
        }
      }
    }
    return out;
  });
  rep.consoleErrors = await page.evaluate(() => (window.__logbuf || []).filter((l) => /error|undefined is not|cannot read|failed/i.test(l)).slice(0, 25));

  // dismiss blocking modal
  rep.dismissed = await page.evaluate(() => {
    const closed = [];
    for (let k = 0; k < 6; k++) {
      const mask = document.querySelector(".codeIndexDialogMask, .dialogMask");
      if (!mask) break;
      const btns = [...mask.querySelectorAll("img,button,.closeImg,.close,.btnClose")];
      const b = btns.find((x) => /close|关闭/i.test((x.getAttribute("src") || "") + (x.className || "")));
      if (b) { const r = b.getBoundingClientRect(); b.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); }
      else { const r = mask.getBoundingClientRect(); mask.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + 5, clientY: r.y + 5 })); }
      closed.push(!!b);
    }
    return closed;
  });
  await page.waitForTimeout(1800);
  await page.keyboard.press("Escape").catch(() => {});
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `evidence/90-diff/${MODE}-${GAME}-entry.png` });

  // open the map
  try { await page.locator("text=菜单").first().click({ timeout: 20000, force: true }); } catch (e) { log("menu click:", e.message.split("\n")[0]); }
  await page.waitForTimeout(3200);
  rep.map = await page.evaluate(() => {
    const box = document.querySelector(".chkBOx");
    const chips = [...document.querySelectorAll(".smalli")];
    const items = [...document.querySelectorAll(".el-carousel__item")];
    return {
      boxText: box ? box.innerText.replace(/\s+/g, " ").trim().slice(0, 250) : null,
      pages: items.length, chipCount: chips.length,
      firstChips: chips.slice(0, 6).map((c, i) => ({ i, text: (c.textContent || "").trim(),
        stars: [...c.querySelectorAll("i")].map((x) => (getComputedStyle(x).display !== "none" ? "ON" : "off")) })),
      litStarsTotal: chips.reduce((n, c) => n + [...c.querySelectorAll("i")].filter((x) => getComputedStyle(x).display !== "none").length, 0),
    };
  });
  await page.screenshot({ path: `evidence/90-diff/${MODE}-${GAME}-map.png` });

  // click the 4 map buttons
  rep.buttons = [];
  for (const name of ["关卡地图", "操作说明", "背景故事", "知识回顾"]) {
    const clicked = await page.evaluate((n) => {
      const els = [...document.querySelectorAll(".chkBOx span, .chkBOx div, .chkBOx a")];
      const el = els.find((e) => (e.textContent || "").trim() === n && e.getBoundingClientRect().width > 0);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
      return true;
    }, name);
    await page.waitForTimeout(2600);
    const after = await page.evaluate(() => {
      const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => {
        const r = e.getBoundingClientRect(); const st = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && st.display !== "none" && st.visibility !== "hidden" && st.opacity !== "0";
      });
      return {
        bigImg: vis(".bigImg").map((e) => (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 300)),
        explain: vis(".explainDialog").map((e) => (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 300)),
        imgs: vis(".bigImg img, .explainDialog img, .videoMaskContainer img").map((e) => ({ src: (e.getAttribute("src") || e.style.backgroundImage || "").slice(0, 130), w: e.getBoundingClientRect().width | 0, h: e.getBoundingClientRect().height | 0 })),
        video: vis("video").map((e) => ({ src: (e.getAttribute("src") || (e.querySelector("source") || {}).src || "").slice(0, 130), w: e.getBoundingClientRect().width | 0, h: e.getBoundingClientRect().height | 0 })),
        bgImages: vis(".explainDialog02, .bigImg div").map((e) => (e.style.backgroundImage || "").slice(0, 140)),
      };
    });
    rep.buttons.push({ name, clicked, after });
    await page.screenshot({ path: `evidence/90-diff/${MODE}-${GAME}-btn-${name}.png` });
  }
  rep.requests = reqs.slice(0, 80);
} catch (e) {
  rep.error = String(e && e.stack || e).slice(0, 1200);
  log("ERROR", rep.error.split("\n")[0]);
} finally {
  writeFileSync(OUT, JSON.stringify(rep, null, 1));
  log("wrote", OUT);
  await browser.close().catch(() => {});
}
console.log(JSON.stringify({ head: rep.head, bridge: rep.bridge, editor: rep.editor, dialogs: rep.dialogs, map: rep.map, buttons: (rep.buttons || []).map((b) => ({ n: b.name, clicked: b.clicked, bigImg: b.after.bigImg, explain: b.after.explain, imgs: b.after.imgs, video: b.after.video, bg: b.after.bgImages })) }, null, 1).slice(0, 14000));
