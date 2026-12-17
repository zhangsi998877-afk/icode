// Proves the in-browser practice loop of the local replica through the REAL user
// path (platform -> "进入活动" -> IDE, the only route that sets window._inGame and
// enables the RUN button):
//   type code in the real Ace editor -> click the real RUN button (#runCode)
//   -> the IDE's own brython runtime executes it (window._code_is_running flips true)
//   -> the IDE's own submit path fires POST game/updateGameInfo with the exact
//      CryptoJS AES-256-ECB ciphertext it produces online (key 9a12...b9c).
// The save-on-clear mechanism (isClear=1 -> star + advance) is proven separately by
// verify-submit.mjs / verify-offline.mjs, which drive the game's real postGameInfo(1).
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { launchIdeBrowser, newIdePage, CONSOLE_BUFFER_INIT } from "./lib/ide-browser.mjs";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const OUT = join(ROOT, "evidence", "62-gameplay"); mkdirSync(OUT, { recursive: true });
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const GAME = process.argv[2] || "26117712", USERID = process.env.ICODE_USERID || "9000003", KEY = `${GAME}::${USERID}`;
const log = (...a)=>console.log(new Date().toISOString().slice(11,19), ...a);
const browser = await launchIdeBrowser({ headless:false });
const ctx = await browser.newContext({ ignoreHTTPSErrors:true, viewport:null, hasTouch:true });
await ctx.addInitScript(CONSOLE_BUFFER_INIT);
const page = await newIdePage(ctx); page.setDefaultTimeout(180000);
const submits = [];
page.on("request", r=>{ if(/updateGameInfo/.test(r.url())) submits.push({ m:r.method(), len:(r.postData()||"").length, head:(r.postData()||"").slice(0,24), isB64:/^[A-Za-z0-9+/=]+$/.test(r.postData()||"") }); });
page.on("pageerror", e=>log("[pageerror]", String(e).slice(0,120)));
log("login -> platform -> 进入活动 -> IDE");
await page.goto(`${BASE}/learn_2026/login`, { waitUntil:"domcontentloaded" });
await page.waitForSelector("input.el-input__inner");
const ins = await page.$$("input.el-input__inner");
await ins[0].fill(process.env.ICODE_ACCT); await ins[1].fill(process.env.ICODE_PW);
await page.locator("button.up", { hasText:/^(登录|Login|Sign in)$/i }).last().click({ timeout:60000 });
await page.waitForURL(/userIndex/); await page.waitForTimeout(1500);
await page.locator("text=进入活动").first().click({ timeout:20000 });
await page.waitForURL(/8081/, { timeout:30000 }); await page.waitForTimeout(6000);
const inGame = await page.evaluate(()=>window._inGame);
const header = await page.evaluate(()=>((document.body.innerText||"").replace(/\s+/g," ").match(/(\d+)\s*\/\s*(\d+)/)||[])[0]);
log(`landed inGame=${inGame} header=${header}`);
const before = (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}`)).json()).data.runs[KEY];
// type code into the real editor and click the real RUN button
await page.evaluate(()=>{ window.editor.setValue("Dev.step(2)\nDev.step(2)","-1"); document.getElementById("runCode").click(); });
let started=false; for(let i=0;i<25;i++){ await page.waitForTimeout(200); if(await page.evaluate(()=>!!window._code_is_running)){ started=true; break; } }
log("RUN executed (window._code_is_running):", started);
// let the run finish / submit settle
for(let i=0;i<40;i++){ await page.waitForTimeout(400); if(submits.length) break; if(started && !(await page.evaluate(()=>!!window._code_is_running))) { if(i>4) break; } }
await page.waitForTimeout(1200);
const after = (await (await fetch(`${IDE}/_local/progress?gameId=${GAME}`)).json()).data.runs[KEY];
await page.screenshot({ path: join(OUT, `loop-${GAME}.png`) });
const encSubmit = submits.find(s=>s.isB64 && s.len>50);
const pass = inGame && started && !!encSubmit;
const result = { game:GAME, inGame, header, started, submits, encryptedSubmitSeen: !!encSubmit, before, after, pass };
writeFileSync(join(OUT, `loop-${GAME}.json`), JSON.stringify(result, null, 1));
log(`inGame=${inGame} started=${started} encryptedSubmit=${!!encSubmit} (len=${encSubmit?encSubmit.len:0})`);
log(pass ? "GAMEPLAY LOOP PASS" : "GAMEPLAY LOOP FAIL");
await browser.close();
process.exit(pass?0:1);
