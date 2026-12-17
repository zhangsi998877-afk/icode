// Fast, browser-free proof that every per-level bg/music referenced by the 720 levels
// is served from the local server with real bytes (200 + size), using the asset-url map.
import { readFileSync, writeFileSync } from "node:fs";
const IDE="http://127.0.0.1:8081";
const GAMES=["26117701","26117702","26117711","26117712","26117721","26117722"];
const map=JSON.parse(readFileSync("ide-live/asset-url-map.json","utf8"));
const byPath=new Map(map.map(r=>[r.path,r]));
const want=new Map(); // resource path -> {type,levels}
let levelCount=0;
for(const g of GAMES){ const cfg=JSON.parse(readFileSync(`ide-live/gameconfig/${g}.json`,"utf8"));
  for(const k of Object.keys(cfg.Mars_MarsSheetData)){ const lv=cfg.Mars_MarsSheetData[k]; levelCount++;
    want.set("bg/"+lv.bgImg,{type:"bg",lv:k,g}); want.set("musics/"+String(lv.musicFile).replace(/\.(mp3|mp4)$/,""),{type:"music",lv:k,g});
  } }
const rows=[];
for(const [resPath,info] of want){
  const mapRow=byPath.get(resPath+".mp3")||byPath.get(resPath)||byPath.get(resPath+".jpg")||byPath.get(resPath+".png");
  let status=0,bytes=0,url=mapRow?mapRow.url:null,err=null;
  if(!url){ err="no-map-row"; }
  else { const r=await fetch(IDE+url); status=r.status; const buf=await r.arrayBuffer(); bytes=buf.byteLength; if(status!==200||bytes<1000) err=`status=${status} bytes=${bytes}`; }
  rows.push({resPath,type:info.type,url,status,bytes,err});
}
const bad=rows.filter(r=>r.err);
const byType={bg:rows.filter(r=>r.type==="bg"),music:rows.filter(r=>r.type==="music")};
console.log(`levels=${levelCount} distinctResources=${rows.length} bg=${byType.bg.length} music=${byType.music.length}`);
for(const t of ["bg","music"]){ const g=byType[t]; const okc=g.filter(r=>!r.err).length; console.log(`  ${t}: ${okc}/${g.length} served locally with bytes`); }
for(const b of bad) console.log("  !",b.resPath,b.err,b.url);
writeFileSync("evidence/64-level-assets/http-fetch.json", JSON.stringify({levelCount,rows,bad,pass:bad.length===0},null,1));
console.log(bad.length===0?"HTTP-ASSETS PASS":"HTTP-ASSETS FAIL");
process.exit(bad.length===0?0:1);
