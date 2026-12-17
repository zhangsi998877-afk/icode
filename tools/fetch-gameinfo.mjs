import fs from 'node:fs';
const B="https://service.icode.org.cn";
const c=JSON.parse(fs.readFileSync('app/data/catalog.json','utf8'));
const arr=Array.isArray(c)?c:(c.tracks||c.list||[]);
const out={};
for(const t of arr){
  const gid=t.gameId;
  try{
    const r=await fetch(`${B}/game/queryGameInfo?gameId=${gid}`,{headers:{Origin:"https://c.icode.org.cn",Accept:"application/json"},signal:AbortSignal.timeout(30000)});
    const j=await r.json();
    if(j&&j.code===0&&j.data){
      out[gid]=j.data;
      const cfgLv=Object.keys(JSON.parse(fs.readFileSync(`ide-live/gameconfig/${gid}.json`,'utf8')).Mars_StageData||{}).length;
      const flag = (j.data.maxLevel!==cfgLv) ? "  <<< maxLevel!=cfg("+cfgLv+")" : "";
      console.log(gid, "maxLevel="+j.data.maxLevel, "|", j.data.gameName, flag);
    } else console.log(gid, "ERR", JSON.stringify(j).slice(0,80));
  }catch(e){ console.log(gid,"EXC",String(e.message).slice(0,60)); }
}
fs.writeFileSync('ide-live/gameinfo.json', JSON.stringify(out,null,1));
console.log("saved", Object.keys(out).length);
