import { launchIdeBrowser, newIdePage, waitForLevelRendered } from "./lib/ide-browser.mjs";
import fs from "node:fs";
import { decodePng, diffImages } from "./lib/png.mjs";
import { crop, encodePng } from "./lib/crop-png.mjs";
const GAME=process.argv[2]||"26117711", LEVEL=process.argv[3]||"112", TAG=process.argv[4]||"ab";
const BASE="http://127.0.0.1:8080", IDE="http://127.0.0.1:8081";
const OUT="evidence/99-ship-focus"; fs.mkdirSync(OUT,{recursive:true});
const log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
const gi=(await (await fetch(`${BASE}/game/queryGameInfo`,{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded"},body:"gameId="+GAME})).json()).data;
const phone="135"+String(Date.now()).slice(-8);
const reg=await fetch(`${BASE}/portal/register`,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({phone,password:"ship1234",name:"AB",grade:4,language:"python"})});
const sid=(reg.headers.getSetCookie?reg.headers.getSetCookie():[reg.headers.get("set-cookie")]).join(";").match(/icode_local_sid=([^;]+)/)[1];
const userId=(await reg.json()).data.userId;
const browser=await launchIdeBrowser({headless:true});
const ctx=await browser.newContext({ignoreHTTPSErrors:true,viewport:{width:1680,height:1000}});
await ctx.addCookies([{name:"icode_local_sid",value:sid,domain:"127.0.0.1",path:"/"}]);
const page=await newIdePage(ctx); page.setDefaultTimeout(120000);
await fetch(`${IDE}/_local/level?gameId=${GAME}&level=${LEVEL}&userId=${userId}`);
await page.goto(`${IDE}/?highLevel=1&mode=${gi.gameMode}&game=${GAME}&channel=2026_global`,{waitUntil:"domcontentloaded"});
await waitForLevelRendered(page,90000);
await page.waitForTimeout(12000);
// pause animation for a deterministic A/B
await page.evaluate(()=>{ try{ cc.director.pause(); }catch(e){} });
await page.waitForTimeout(600);
const canvas=await page.$("canvas");
const info=await page.evaluate(()=>{
  const m=window._map; const r={ mapScale:m.scale, mapPos:m.position };
  const ship=m.getChildByName("AirShipNode");
  const q=m.getChildByName("qiqiContainer")|| (m.parent&&m.parent.getChildByName("qiqiContainer"));
  const info=(n)=>n?{name:n.name,pos:{x:n.position.x,y:n.position.y},scale:{x:n.scaleX,y:n.scaleY},anchor:{x:n.anchorX,y:n.anchorY},z:n._localZOrder,parentZ:n.parent&&n.parent._localZOrder,parentName:n.parent&&n.parent.name}:null;
  r.ship=info(ship); r.qiqi=info(q);
  // canvas-space rect of ship node
  const cv=cc.view; const sz=cc.view.getVisibleSize();
  r.visibleSize={w:sz.width,h:sz.height};
  return r;
});
log("INFO", JSON.stringify(info));
fs.writeFileSync(`${OUT}/${TAG}-${GAME}-L${LEVEL}-shotA.png`, await canvas.screenshot());
await page.evaluate(()=>{ const s=window._map.getChildByName("AirShipNode"); if(s) s.active=false; });
await page.waitForTimeout(700);
fs.writeFileSync(`${OUT}/${TAG}-${GAME}-L${LEVEL}-shotB.png`, await canvas.screenshot());
await page.evaluate(()=>{ const s=window._map.getChildByName("AirShipNode"); if(s) s.active=true; });
const a=decodePng(fs.readFileSync(`${OUT}/${TAG}-${GAME}-L${LEVEL}-shotA.png`));
const b=decodePng(fs.readFileSync(`${OUT}/${TAG}-${GAME}-L${LEVEL}-shotB.png`));
const d=diffImages({width:a.width,height:a.height,data:a.data},{width:b.width,height:b.height,data:b.data},24);
log("diff total px", d.total, "diff px", d.count, "bbox", JSON.stringify(d.bbox), "canvas", a.width+"x"+a.height);
if(d.count>0){
  const dd={width:a.width,height:a.height,data:Buffer.alloc(a.data.length)};
  for(let i=0;i<a.width*a.height;i++){ const on=d.mask[i]; dd.data[i*4]=on?255:a.data[i*4]; dd.data[i*4+1]=on?0:a.data[i*4+1]; dd.data[i*4+2]=on?0:a.data[i*4+2]; dd.data[i*4+3]=255; }
  fs.writeFileSync(`${OUT}/${TAG}-${GAME}-L${LEVEL}-shipdiff.png`, encodePng(dd.width,dd.height,dd.px||dd.data));
  const {x,y,w,h}=d.bbox; const S=Math.max(2,Math.min(6,Math.floor(300/Math.max(w,h))));
  const z=crop({w:a.width,h:a.height,px:a.data},Math.max(0,x-30),Math.max(0,y-30),Math.min(a.width,w+60),Math.min(a.height,h+60),S);
  fs.writeFileSync(`${OUT}/${TAG}-${GAME}-L${LEVEL}-shipzoom.png`, encodePng(z.w,z.h,z.px));
  log("wrote shipdiff + shipzoom", "zoom scale",S);
}
await browser.close();
