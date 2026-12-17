// verify-offline.mjs: prove each assigned level really loads on the path a student
// actually takes (assign level N -> open the IDE), and assert the STAGE that was built
// (GameConfig rawLevel), not just the header text.
//
// Why this changed: the old loop set /_local/level and then called the IDE's internal
// _getGameInfoAndEnterStage() in the SAME session. checkPointer/getCheckPointer now honours
// the level the client asks for (currentPointer) -- that is what makes the level-select map
// work -- and the IDE's Vuex `selectedPoint` is a per-session value that no server-side
// answer can refresh. Re-entering in the same session therefore replays the stale pointer.
// Production has the same property; it never moves the pointer out of band, so it never shows.
// Reloading the IDE (what "student opens level N" means) initialises selectedPoint from
// queryUserGameInfo and is the honest test.
const fs = require("node:fs");
const p = "tools/verify-offline.mjs";
let s = fs.readFileSync(p, "utf8");

const oldBoot = `await page.goto(\`\${IDE_BASE}/?highLevel=1&mode=\${MODE}&game=\${GAME}&channel=learn_2026\`, { waitUntil: "domcontentloaded", timeout: 180000 });
if (!(await waitForLevelRendered(page, 120000))) throw new Error("level did not render offline");
await page.waitForFunction(() => {
  const m = document.getElementById("icode-html-loading");
  return (!m || getComputedStyle(m).display === "none") && window.__icodeLoader && window.__icodeLoader.percent >= 100;
}, { timeout: 60000 }).catch(() => {});
log("IDE booted offline");

const wired = await page.evaluate(() => {
  const scene = window.cc.director.getScene();
  const canvas = scene.getChildByName("Canvas");
  for (const c of (canvas._components || [])) if (typeof c.enterStage === "function") { window.__stageComp = c; return true; }
  return false;
});
if (!wired) throw new Error("Canvas.enterStage not found");

const rows = [];
for (const lv of LEVELS) {
  const before = failedResponses.length;
  await (await fetch(\`\${IDE_BASE}/_local/level?gameId=\${GAME}&level=\${lv}&userId=\${USERID}\`)).json();
  await page.evaluate((gid) => window.__stageComp._getGameInfoAndEnterStage(gid), Number(GAME));
  let header = null;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    header = await page.evaluate(() => (((document.body.innerText || "").replace(/\\s+/g, " ").match(/(\\d+)\\s*\\/\\s*(\\d+)/) || [])[1] || null));
    if (header === String(lv)) break;
  }
  // The maze is only built once loadTileMap's success callback fires (_inGame),
  // so wait for that instead of assuming the shell painted means the stage loaded.
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(250);
    if (await page.evaluate(() => window._inGame === true)) break;
  }
  await page.waitForTimeout(700);
  const fails = failedResponses.slice(before);
  const canvas = await page.evaluate(() => { const c = document.querySelector("canvas"); return c ? c.width + "x" + c.height : null; });
  const inGame = await page.evaluate(() => window._inGame === true);
  rows.push({ level: lv, header, canvas, inGame, fails });
  log(\`  level \${lv}: header=\${header} canvas=\${canvas} inGame=\${inGame} fails=\${fails.length}\`);
  if (lv === LEVELS[0] || lv === LEVELS[LEVELS.length - 1]) await page.screenshot({ path: join(OUT, \`offline-level-\${lv}.png\`) });
}`;

const neuBoot = `const gameCfg = await (await fetch(\`\${IDE_BASE}/GameConfig/\${GAME}.json\`)).json();
const wantRaw = (lv) => gameCfg.Mars_MarsSheetData[String(lv)] && gameCfg.Mars_MarsSheetData[String(lv)].rawLevel;

// Boot helper: a fresh IDE load is exactly what "a student opens level N" means, and it is
// the only way selectedPoint gets re-initialised from the account's saved pointer.
async function bootIde() {
  await page.goto(\`\${IDE_BASE}/?highLevel=1&mode=\${MODE}&game=\${GAME}&channel=learn_2026\`, { waitUntil: "domcontentloaded", timeout: 180000 });
  if (!(await waitForLevelRendered(page, 120000))) throw new Error("level did not render offline");
  await page.waitForFunction(() => {
    const m = document.getElementById("icode-html-loading");
    return (!m || getComputedStyle(m).display === "none") && window.__icodeLoader && window.__icodeLoader.percent >= 100;
  }, { timeout: 60000 }).catch(() => {});
  const wired = await page.evaluate(() => {
    const scene = window.cc.director.getScene();
    const canvas = scene.getChildByName("Canvas");
    for (const c of (canvas._components || [])) if (typeof c.enterStage === "function") { window.__stageComp = c; return true; }
    return false;
  });
  if (!wired) throw new Error("Canvas.enterStage not found");
  // The maze is only built once loadTileMap's success callback fires (_inGame),
  // so wait for that instead of assuming the shell painted means the stage loaded.
  for (let i = 0; i < 80; i++) {
    await page.waitForTimeout(250);
    if (await page.evaluate(() => window._inGame === true)) break;
  }
  await page.waitForTimeout(700);
}

const rows = [];
for (const lv of LEVELS) {
  const before = failedResponses.length;
  await (await fetch(\`\${IDE_BASE}/_local/level?gameId=\${GAME}&level=\${lv}&userId=\${USERID}\`)).json();
  await bootIde();
  let header = null;
  for (let i = 0; i < 40; i++) {
    await page.waitForTimeout(250);
    header = await page.evaluate(() => (((document.body.innerText || "").replace(/\\s+/g, " ").match(/(\\d+)\\s*\\/\\s*(\\d+)/) || [])[1] || null));
    if (header === String(lv)) break;
  }
  const fails = failedResponses.slice(before);
  const canvas = await page.evaluate(() => { const c = document.querySelector("canvas"); return c ? c.width + "x" + c.height : null; });
  const inGame = await page.evaluate(() => window._inGame === true);
  // Ground truth for "the right level is on the canvas": the stage the game actually built.
  const stage = await page.evaluate(() => { const d = window.bridge.getCurrentLevelData(); return { levelid: d.levelid, rawLevel: d.rawLevel }; });
  const want = wantRaw(lv);
  const rightStage = stage.levelid === lv && stage.rawLevel === want;
  rows.push({ level: lv, header, canvas, inGame, fails, stage, wantRaw: want, rightStage });
  log(\`  level \${lv}: header=\${header} stage=\${stage.levelid} rawLevel=\${stage.rawLevel}/\${want} inGame=\${inGame} canvas=\${canvas} fails=\${fails.length}\`);
  if (lv === LEVELS[0] || lv === LEVELS[LEVELS.length - 1]) await page.screenshot({ path: join(OUT, \`offline-level-\${lv}.png\`) });
}
log("IDE booted offline");`;

if (!s.includes(oldBoot)) throw new Error("boot/loop anchor not found");
s = s.replace(oldBoot, neuBoot);

const oldPass = `const pass = blocked.length === 0 && rows.every((r) => r.header === String(r.level) && r.canvas && r.inGame && r.fails.length === 0) && submit && submit.code === 0;`;
const neuPass = `const pass = blocked.length === 0 && rows.every((r) => r.header === String(r.level) && r.rightStage && r.canvas && r.inGame && r.fails.length === 0) && submit && submit.code === 0;`;
if (!s.includes(oldPass)) throw new Error("pass anchor not found");
s = s.replace(oldPass, neuPass);

fs.writeFileSync(p, s);
console.log("verify-offline.mjs updated");
