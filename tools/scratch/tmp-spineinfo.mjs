import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const gi = (await (await fetch(`${BASE}/game/queryGameInfo`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "gameId=26117711" })).json()).data;
const phone = "135" + String(Date.now()).slice(-8);
const reg = await fetch(`${BASE}/portal/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, password: "ship1234", name: "骨架", grade: 4, language: "python" }) });
const sid = (reg.headers.getSetCookie ? reg.headers.getSetCookie() : [reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId = (await reg.json()).data.userId;
const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1680, height: 1000 } });
await ctx.addCookies([{ name: "icode_local_sid", value: sid, domain: "127.0.0.1", path: "/" }]);
const page = await newIdePage(ctx); page.setDefaultTimeout(90000);
await fetch(`${IDE}/_local/level?gameId=26117711&level=112&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=26117711&channel=2026_global`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(5000);
const out = await page.evaluate(() => {
  const cc = window.cc;
  const mc = cc.find("Canvas/dragNode/container/mapContainer");
  const m = mc.getComponent("MapComponent");
  const as = m.airShips[0];
  const sk = as.spine && (as.spine.skeleton || as.spine._skeleton);
  const sd = as.spine && as.spine.skeletonData;
  const res = { curDir: as.curDir, skeletonDataName: sd && sd.name, skeletonDataUuid: sd && sd.uuid,
    nodeScale: [as.node.scaleX, as.node.scaleY],
    slots: sk ? sk.slots.map(s => ({ slot: s.name, bone: s.bone && s.bone.name, att: s.attachment && s.attachment.name, region: s.attachment && s.attachment.region && s.attachment.region.name })) : [],
    bones: sk ? sk.bones.map(b => ({ n: b.name, parent: b.parent && b.parent.name, x: b.data.x, y: b.data.y, len: b.data.length })) : [],
    skins: sd && sd.skins ? Object.keys(sd.skins) : null,
    anims: sd && sd.animations ? Object.keys(sd.animations) : null,
    skeletonJson: sd && sd.skeleton ? { hash: sd.skeleton.hash, spine: sd.skeleton.spine, width: sd.skeleton.width, height: sd.skeleton.height, bones: (sd.skeleton.bones||[]).length, slots: (sd.skeleton.slots||[]).length } : null,
  };
  // qiqi
  const q = cc.find("Canvas/dragNode/container/mapContainer/qiqiContainer");
  res.qiqiChildren = q ? q.children.map(c => ({ n: c.name, z: c.zIndex, pos: [c.x, c.y], scale: [c.scaleX, c.scaleY] })) : null;
  const qi = m && cc.find("Canvas/dragNode/container/mapContainer/qiqiContainer/QIQI");
  return res;
});
console.log(JSON.stringify(out, null, 1));
await browser.close();
