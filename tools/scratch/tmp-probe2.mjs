import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
const GAME = process.argv[2] || "26117711", LEVEL = process.argv[3] || "112";
const IDE = "http://127.0.0.1:8081", BASE = "http://127.0.0.1:8080";
const OUT = "evidence/95-render"; mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=" + GAME })).json()).data;
const phone = "138" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "x1234567", name: "a", grade: 4, language: "python" }) });
const rb = await reg.json();
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = rb.data.userId;
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(90000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(8000);
const canvas = await page.$("canvas");
const clip = await canvas.boundingBox();
log("canvas box", JSON.stringify(clip));
async function shot(name){ const b = await page.screenshot({ clip }); writeFileSync(`${OUT}/${GAME}-L${LEVEL}-${name}.png`, b); return b; }
await shot("A-normal");
// B: hide ground tile map
await page.evaluate(() => { const cc=window.cc; const tm=cc.find("Canvas/dragNode/container/mapContainer/TileMap"); window.__tm=tm; tm.active=false; });
await page.waitForTimeout(900); await shot("B-noground");
await page.evaluate(() => { window.__tm.active=true; });
await page.waitForTimeout(600);
// C: move ship to empty space
await page.evaluate(() => { const cc=window.cc; const mc=cc.find("Canvas/dragNode/container/mapContainer"); const m=mc.getComponent("MapComponent"); const n=m.airShips[0].node; window.__n=n; window.__p=[n.x,n.y]; n.x=n.x+500; n.y=n.y+300; });
await page.waitForTimeout(900); await shot("C-moved");
await page.evaluate(() => { const n=window.__n; n.x=window.__p[0]; n.y=window.__p[1]; });
await page.waitForTimeout(600);
// D: ship in front (huge zIndex) and tile map hidden
await page.evaluate(() => { const cc=window.cc; const tm=cc.find("Canvas/dragNode/container/mapContainer/TileMap"); tm.active=false; const mc=cc.find("Canvas/dragNode/container/mapContainer"); const m=mc.getComponent("MapComponent"); m.airShips[0].node.zIndex=99999; });
await page.waitForTimeout(900); await shot("D-front");
log("done");
await browser.close();
