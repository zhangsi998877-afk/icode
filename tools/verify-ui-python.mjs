import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire("D:/kaifa_stu/icode/.rea-runtime/node_modules/");
const { chromium } = require("playwright-core");
const md5 = (s) => createHash("md5").update(String(s)).digest("hex");
const B = "http://127.0.0.1:8080";

const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

// log in through the real API so the cookie lands in the browser context
const ev = await (await fetch(B + "/event/getEvent?channel=learn_2026")).json();
const li = await fetch(B + "/user/channel/userLogin", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ email: "student@local.test", password: md5("123456"), eventCode: ev.data.eventCode }) });
const sid = li.headers.get("set-cookie").split(";")[0].split("=")[1];
await ctx.addCookies([{ name: "icode_local_sid", value: sid, url: B }]);

await page.goto(B + "/practice.html?channel=learn_2026&game=26117711", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

const tabs = await page.$$eval(".trackbar button", (els) => els.map((e) => e.textContent.trim()));
const cells = await page.$$eval(".lv", (els) => els.length);
console.log("track tabs:", tabs.length, JSON.stringify(tabs));
console.log("level cells:", cells);

// open python level 1 and submit a correct solution
await page.click('.lv[data-id="1"]');
await page.waitForTimeout(400);
const task = (await page.textContent("#lvTask") || "").trim();
console.log("task shown:", task.slice(0, 60));
await page.fill("#code", "a, b = map(int, input().split())\nprint(a - b)\n");
await page.click("#runBtn");
await page.waitForTimeout(2500);
const verdict = (await page.textContent("#msg") || "").trim();
const progTxt = (await page.textContent("#prog") || "").replace(/\s+/g, " ").trim();
console.log("verdict after correct:", JSON.stringify(verdict.slice(0, 160)));
console.log("progress bar:", progTxt.slice(0, 140));

// now a wrong answer
await page.fill("#code", "print('NOPE')\n");
await page.click("#runBtn");
await page.waitForTimeout(2500);
console.log("verdict after wrong:", JSON.stringify((await page.textContent("#msg") || "").trim().slice(0, 160)));

await page.screenshot({ path: "./evidence/31-practice-ui.png", fullPage: false });
console.log("page errors:", errors.length, errors.slice(0, 3).join(" | "));
await browser.close();

