import { createRequire } from "node:module";
import { createHash } from "node:crypto";
const require = createRequire("D:/kaifa_stu/icode/.rea-runtime/node_modules/");
const { chromium } = require("playwright-core");
const md5 = (s) => createHash("md5").update(String(s)).digest("hex");
const B = "http://127.0.0.1:8080";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
const ev = await (await fetch(B + "/event/getEvent?channel=learn_2026")).json();
const li = await fetch(B + "/user/channel/userLogin", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ email: "student@local.test", password: md5("123456"), eventCode: ev.data.eventCode }) });
await ctx.addCookies([{ name: "icode_local_sid", value: li.headers.get("set-cookie").split(";")[0].split("=")[1], url: B }]);

async function gotoTrack(gid, name) {
  await page.goto(`${B}/practice.html?channel=learn_2026&game=${gid}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(900);
  const tabs = await page.$$eval(".trackbar button", (e) => e.map((x) => x.textContent.trim()));
  const cells = await page.$$eval(".lv", (e) => e.length);
  console.log(`\n[${name}] tabs=${tabs.length} cells=${cells} tabs=${JSON.stringify(tabs)}`);
}

// ---- blockly ----
await gotoTrack("26117701", "图形化小低组");
await page.click('.lv[data-id="1"]');
await page.waitForTimeout(400);
console.log("task:", (await page.textContent("#lvTask")).trim().slice(0, 50));
const nBlocks = await page.$$eval("#blocks .block", (e) => e.length);
console.log("blocks offered:", nBlocks);
// click every block -> they append into the answer slot in that exact order
for (let i = 0; i < nBlocks; i++) { await page.click(`#blocks .block:not(.used)`); await page.waitForTimeout(120); }
const slots = await page.$$eval("#slots .slot", (e) => e.map((x) => x.textContent.trim()));
console.log("slots filled:", JSON.stringify(slots));
await page.click("#checkBlk");
await page.waitForTimeout(1500);
console.log("blockly verdict:", JSON.stringify((await page.textContent("#msg")).trim().slice(0, 120)));
await page.screenshot({ path: "./evidence/32-practice-blockly.png" });

// ---- cpp ----
await gotoTrack("26117722", "C++中学组");
await page.click('.lv[data-id="1"]');
await page.waitForTimeout(400);
console.log("\ncpp code shown:", (await page.textContent("#cppCode")).replace(/\s+/g, " ").trim().slice(0, 110));
const choices = await page.$$eval("#choices .choice", (e) => e.map((x) => x.textContent.trim()));
console.log("choices:", JSON.stringify(choices));
for (let i = 0; i < choices.length; i++) {
  await page.click(`#choices .choice:nth-child(${i + 1})`);
  await page.waitForTimeout(700);
  const m = (await page.textContent("#msg")).trim();
  console.log(`  choose "${choices[i]}" -> ${JSON.stringify(m.slice(0, 70))}`);
  if (m.includes("通过") || m.includes("恭喜")) break;
}
await page.screenshot({ path: "./evidence/33-practice-cpp.png" });
console.log("\npage errors:", errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
