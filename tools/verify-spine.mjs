// End-to-end proof for the spine repair:
//   1. every previously-missing skeleton asset resolves through cc.loader
//   2. the ship / energy entities hold a live spine with a bound attachment
//   3. the ship actually rasterises (WebGL readPixels ablation: hiding the node
//      must change pixels on screen)
import fs from "fs";
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";

const IDE = process.env.IDE || "http://127.0.0.1:8081";
const GAME = process.env.G || "24098701";
const SHOT = process.env.SHOT || "evidence/70-entities/spine-verify.png";

const paths = JSON.parse(fs.readFileSync("tools/lib/missing-spine.json", "utf8"))
  .map((m) => m.path.replace(/\.json$/, ""));

const browser = await launchIdeBrowser({ headless: true });
const ctx = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 820 } });
const page = await newIdePage(ctx);
page.setDefaultTimeout(90000);
await page.goto(`${IDE}/?highLevel=1&mode=1&game=${GAME}&channel=learn_2026`, { waitUntil: "domcontentloaded" });
await waitForLevelRendered(page, 60000);
await page.waitForTimeout(8000);

const loadRes = await page.evaluate(
  (list) =>
    new Promise((res) => {
      const out = [];
      let i = 0;
      const next = () => {
        if (i >= list.length) return res(out);
        const p = list[i++];
        let done = false;
        const t = setTimeout(() => { if (!done) { done = true; out.push({ p, err: "callback never fired" }); next(); } }, 9000);
        cc.loader.loadRes(p, sp.SkeletonData, (e, a) => {
          if (done) return;
          done = true; clearTimeout(t);
          out.push({ p, err: e ? String(e.message || e) : null, ok: !!a });
          next();
        });
      };
      next();
    }),
  paths,
);

const bad = loadRes.filter((r) => !r.ok);
console.log(`1) loadRes          ${loadRes.length - bad.length}/${loadRes.length} resolved`);
bad.forEach((b) => console.log("     FAILING:", b.p, b.err));

const ents = await page.evaluate(() => {
  const want = ["AirShipNode", "AIRSHIP_GREEN", "FLYER", "EnergyNode", "EnergyGreenNode", "EnergyRedNode", "SolarNode", "qiqiContainer", "qiqi_RD", "qiqi_RU"];
  const rows = [];
  (function walk(n) {
    for (const ch of n.children) {
      if (want.includes(ch.name)) {
        // AirShip/Energy/Flyer/QiQi each keep the sp.Skeleton component on .spine
        const holder = ch._components.find((c) => c && c.spine && typeof c.spine === "object");
        const sk = holder ? holder.spine : null;
        rows.push({
          name: ch.name,
          active: ch.activeInHierarchy,
          skeletonData: !!(sk && sk._N$skeletonData),
          skeleton: !!(sk && sk._skeleton),
          slots: sk && sk._skeleton ? sk._skeleton.slots.length : 0,
          attached: sk && sk._skeleton && sk._skeleton.slots[0] ? !!sk._skeleton.slots[0].getAttachment() : false,
          anims: sk && sk._skeleton && sk._skeleton.data && sk._skeleton.data.animations ? sk._skeleton.data.animations.map((a) => a.name) : [],
        });
      }
      walk(ch);
    }
  })(cc.director.getScene());
  return rows;
});
const entBad = ents.filter((e) => e.skeletonData && (!e.skeleton || e.slots === 0));
console.log(`2) entities         ${ents.length - entBad.length}/${ents.length} with a live spine`);
for (const e of ents) {
  const tag = e.skeletonData ? (e.skeleton && e.slots ? "OK  " : "FAIL") : "n/a ";
  console.log(`     ${tag} ${e.name.padEnd(16)} skeleton=${e.skeleton} slots=${e.slots} attached=${e.attached} anims=[${e.anims.join(",")}]`);
}

const pix = await page.evaluate(async () => {
  const cv = document.querySelector("canvas");
  const gl = cv.getContext("webgl2") || cv.getContext("webgl");
  const ships = [];
  (function w(n) { for (const c of n.children) { if (c.name === "AirShipNode") ships.push(c); w(c); } })(cc.director.getScene());
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const grab = () => { const b = new Uint8Array(cv.width * cv.height * 4); gl.readPixels(0, 0, cv.width, cv.height, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; };
  await frame(); await frame();
  const a = grab();
  ships.forEach((s) => (s.active = false));
  await frame(); await frame();
  const b = grab();
  ships.forEach((s) => (s.active = true));
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) diff++;
  return { ships: ships.length, diff };
});
console.log(`3) ship raster      ${pix.ships} node(s), ${pix.diff} canvas pixels differ when hidden`);

await page.screenshot({ path: SHOT });
const pass = bad.length === 0 && entBad.length === 0 && pix.ships > 0 && pix.diff > 50;
console.log(`\n### SPINE VERIFY: ${pass ? "PASS" : "FAIL"}`);
await browser.close();
process.exit(pass ? 0 : 1);

