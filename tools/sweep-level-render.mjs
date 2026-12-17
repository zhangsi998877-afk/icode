// Live render sweep for one track: for every level, load it in a real browser,
// then prove (by A/B pixel diff) whether each declared spaceship actually paints.
// Also records terrain coverage and time-to-ship-ready.
import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs"; import path from "node:path";
import { decodePng } from "./lib/png.mjs";

const GAME = process.argv[2] || "26117711";
// A track only has as many levels as the catalog says. Sweeping a 30-level track
// as if it had 120 wastes minutes on empty levels and pollutes the report with
// phantom rows, so the real length comes from the standing audit when available.
function trackLength(gameId) {
  try {
    const a = JSON.parse(fs.readFileSync("evidence/100-standing-audit/level-support-audit.json", "utf8"));
    const t = (a.tracks || []).find((x) => String(x.gameId) === String(gameId));
    if (t && t.levels > 0) return t.levels;
  } catch (e) { /* fall through to 120 */ }
  return 120;
}
const LEVELS = process.argv[3] ? process.argv[3].split(",").map(Number)
  : Array.from({ length: trackLength(GAME) }, (_, i) => i + 1);
const BASE="http://127.0.0.1:8080", IDE="http://127.0.0.1:8081";
const OUT = path.join("evidence","100-standing-audit",`sweep-${GAME}`);
fs.mkdirSync(OUT,{recursive:true});
// A subset run must not overwrite the full-track report: report-all.json is
// what the catalogue summary reads, and a 3-level run used to clobber it.
// The report file name has to stay short: a 120-level list joined into the name
// overflows the Windows path limit and the write fails with ENOENT.
const RUN = LEVELS.length === 1
  ? `L${String(LEVELS[0]).padStart(3,"0")}`
  : (LEVELS.length ? `L${String(LEVELS[0]).padStart(3,"0")}-${String(LEVELS[LEVELS.length-1]).padStart(3,"0")}` : "all");
const IDX = JSON.parse(fs.readFileSync("tools/lib/stage-support-index.v2.json","utf8"));
const GC = JSON.parse(fs.readFileSync(path.join("ide-live","gameconfig",GAME+".json"),"utf8"));
const GCD = GC.data||GC;
const sheetKey = Object.keys(GCD).find(k=>/SheetData$/.test(k));
const SHEET = GCD[sheetKey]||{};
const log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);

function pixels(buf){ return decodePng(buf); }
function diffCount(a,b,thr=24){
  let n=0,minX=1e9,minY=1e9,maxX=-1,maxY=-1;
  for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){const i=(y*a.width+x)*4;
    const d=Math.abs(a.data[i]-b.data[i])+Math.abs(a.data[i+1]-b.data[i+1])+Math.abs(a.data[i+2]-b.data[i+2])+Math.abs(a.data[i+3]-b.data[i+3]);
    if(d>thr){n++;if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y;}}
  return {changed:n, bbox:maxX<0?null:{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}};
}
function coverage(img){
  // fraction of pixels that are not the single most common colour = "map actually drawn"
  const cnt=new Map();
  for(let i=0;i<img.width*img.height;i++){const j=i*4;
    const k=(img.data[j]>>3)+","+(img.data[j+1]>>3)+","+(img.data[j+2]>>3);
    cnt.set(k,(cnt.get(k)||0)+1);}
  let top=0; for(const v of cnt.values()) if(v>top) top=v;
  return +(1-top/(img.width*img.height)).toFixed(4);
}

// A level screenshot is only trustworthy once the canvas stops changing. The IDE
// fades the scene in on every level switch, so a shot taken during the fade is
// mostly black and makes the A/B diff report the whole canvas as "changed".
// A blank canvas is also "stable": two consecutive black frames differ nowhere,
// so the old gate accepted a screenshot taken before the scene had painted and
// the level was then reported as "terrain nearly blank". Stability therefore has
// to mean "stopped changing AND actually has content".
const MIN_COVERAGE = 0.05;
async function settle(page, canvas, tries = 25) {
  await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  for (let i = 0; i < tries; i++) {
    const a = await canvas.screenshot();
    await page.waitForTimeout(260);
    const b = await canvas.screenshot();
    const img = decodePng(a);
    const still = diffCount(img, decodePng(b)).changed < img.width * img.height * 0.002;
    const painted = coverage(img) >= MIN_COVERAGE;
    if (still && painted) return { shot: a, stable: true, tries: i + 1 };
    await page.evaluate(() => { try { cc.director.resume(); } catch (e) {} });
    await page.waitForTimeout(240);
    await page.evaluate(() => { try { cc.director.pause(); } catch (e) {} });
  }
  return { shot: await canvas.screenshot(), stable: false, tries };
}

const gi=(await (await fetch(`${BASE}/game/queryGameInfo`,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:"gameId="+GAME})).json()).data;
const phone="136"+String(Date.now()).slice(-8);
const reg=await fetch(`${BASE}/portal/register`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({phone,password:"ship1234",name:"巡检",grade:4,language:"python"})});
const sid=(reg.headers.getSetCookie?reg.headers.getSetCookie():[reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId=(await reg.json()).data.userId;

const browser=await launchIdeBrowser({headless:true});
const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1680,height:1000}});
await ctx.addCookies([{name:"icode_local_sid",value:sid,domain:"127.0.0.1",path:"/"}]);
const page=await newIdePage(ctx); page.setDefaultTimeout(120000);

const results=[];
const REPORT=path.join(OUT,`report-${RUN}.json`);
for(const lv of LEVELS){
  const row=SHEET[String(lv)]||{};
  const raw=row.rawLevel||row.stageId;
  const st=IDX["stage_"+raw]||IDX["Course_"+raw];
  const rec={ level:lv, raw, expectShip:st?st.nShip:null, expectWalk:st?st.nWalk:null, dev:st?st.dev:null };
  try{
    await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${lv}&userId=${userId}`);
    await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`,{waitUntil:"domcontentloaded"});
    const ok=await waitForLevelRendered(page,90000);
    const t0=Date.now();
    // wait until every AirShip node has a live spine animation (assets settled)
    let shipReady=false;
    for(let i=0;i<160;i++){
      shipReady=await page.evaluate(()=>{
        const m=window._map; if(!m) return false;
        // every declared resource must have finished loading, otherwise the spine
        // atlas can still be in flight and the ship legitimately paints nothing.
        let pct=1; try { pct=cc.loader.getPercent(); } catch(e) {}
        if (pct < 1) return false;
        const ships=[]; (function walk(n){ for(const c of n.children){ if(c.getComponent && c.getComponent("AirShip")) ships.push(c); walk(c);} })(m);
        // skeletonData only means the JSON resolved. In this Cocos build the
        // runtime skeleton is not reachable as sp.skeleton, so the usable signal
        // is a current animation entry: it only exists once the data has actually
        // been applied. Pixel truth still comes from the A/B diff below, which
        // re-shoots rather than trusting a single sample.
        return ships.every(s=>{
          const sp=s.getComponent("sp.Skeleton");
          if(!sp || !sp.skeletonData) return false;
          try { return !!sp.getCurrent(0); } catch(e){ return false; }
        });
      });
      if(shipReady) break;
      await page.waitForTimeout(250);
    }
    rec.shipReadyMs=Date.now()-t0; rec.shipReady=shipReady;
    const canvas=await page.$("canvas");
    const st=await settle(page, canvas);
    let bufA=st.shot;
    rec.settleTries=st.tries; rec.stable=st.stable;
    const info=await page.evaluate(()=>{
      const m=window._map; const out={ships:0,devs:0};
      (function walk(n){ for(const c of n.children){
        if(c.getComponent){ if(c.getComponent("AirShip")) out.ships++; if(c.getComponent("QiQi")) out.devs++; } walk(c);} })(m);
      return out;
    });
    rec.liveShips=info.ships; rec.liveDevs=info.devs;
    const hideShips=()=>page.evaluate(()=>{ const m=window._map; (function walk(n){ for(const c of n.children){ if(c.getComponent&&c.getComponent("AirShip")) c.active=false; walk(c);} })(m); });
    const showShips=()=>page.evaluate(()=>{ const m=window._map; (function walk(n){ for(const c of n.children){ if(c.getComponent&&c.getComponent("AirShip")) c.active=true; walk(c);} })(m); });
    await hideShips();
    await page.waitForTimeout(500);
    let bufB=await canvas.screenshot();
    await page.evaluate(()=>{ try{ cc.director.resume(); }catch(e){} });
    let A=pixels(bufA), B=pixels(bufB);
    let d=diffCount(A,B);
    // A declared ship that measures zero pixels is the one result that must never
    // be trusted on a single sample: the atlas can land a frame later. Re-shoot
    // once with the ships restored before calling a level broken.
    let abRetried=false;
    if(rec.expectShip>0 && d.changed===0){
      abRetried=true;
      await showShips(); await page.waitForTimeout(900);
      const bufA2=await canvas.screenshot();
      await hideShips(); await page.waitForTimeout(700);
      bufB=await canvas.screenshot();
      A=pixels(bufA2); B=pixels(bufB); d=diffCount(A,B);
      if(d.changed>0) bufA=bufA2;
    }
    rec.abRetried=abRetried;
    rec.shipPixels=d.changed; rec.shipBbox=d.bbox;
    rec.terrainCoverage=coverage(A);
    rec.ok = ok && (rec.expectShip===0 ? rec.liveShips===0 : (rec.liveShips===rec.expectShip && d.changed>0));
    rec.issues=[];
    if(!ok) rec.issues.push("level did not render");
    if(!rec.stable) rec.issues.push("frame never settled (transition still running)");
    if(rec.expectShip>0 && rec.liveShips!==rec.expectShip) rec.issues.push(`ship count ${rec.liveShips} != declared ${rec.expectShip}`);
    if(rec.expectShip>0 && d.changed===0) rec.issues.push("declared ship paints 0 pixels (INVISIBLE)");
    if(rec.terrainCoverage<0.05) rec.issues.push("terrain nearly blank");
    if(rec.dev && rec.dev.some(c=>!c.ground&&!c.ship&&!c.flyer)) rec.issues.push("dev has no ground/ship/flyer under it (FLOATING)");
    fs.writeFileSync(path.join(OUT,`${RUN}-L${String(lv).padStart(3,"0")}.png`), bufA);
  }catch(e){ rec.error=e.message; rec.ok=false; rec.issues=[`error: ${e.message}`]; }
  results.push(rec);
  fs.writeFileSync(REPORT, JSON.stringify({gameId:GAME,levels:results.length,results},null,1));
  log(`L${String(lv).padStart(3)} ship=${rec.expectShip} live=${rec.liveShips} px=${rec.shipPixels} ready=${rec.shipReadyMs}ms cov=${rec.terrainCoverage} ${rec.ok?"OK":"!! "+rec.issues.join("; ")}`);
}
await browser.close();
const bad=results.filter(r=>!r.ok);
log("DONE", results.length, "levels,", bad.length, "with issues");
for(const b of bad) log("  L"+b.level, (b.issues||[]).join("; "));





