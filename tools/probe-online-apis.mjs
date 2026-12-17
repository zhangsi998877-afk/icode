import crypto from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
const md5=(v)=>crypto.createHash("md5").update(v).digest("hex");
const B="https://service.icode.org.cn";
const r=await fetch(B+"/user/userLogin",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",Origin:"https://c.icode.org.cn"},body:new URLSearchParams({email:process.env.ICODE_ACCT,password:md5(process.env.ICODE_PW)}).toString()});
const lines=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get("set-cookie")];
const jar=[];
for(const line of lines){ const first=line.split(";")[0]; const i=first.indexOf("="); if(i<1) continue;
  const dom=/Domain=([^;]+)/i.exec(line); jar.push(`${dom?dom[1]:"service.icode.org.cn"}=${first.slice(i+1)}`); }
const cookie=jar.join("; ");
console.log("cookie hosts:", jar.map(x=>x.split("=")[0]+"@"+x.split("=")[0]));
const H={"content-type":"application/json",Origin:"https://c.icode.org.cn",Cookie:cookie,Accept:"application/json"};
mkdirSync("evidence/90-diff",{recursive:true});
const out={};
for(const gid of [26137711,26117711]){
  out[gid]={};
  for(const [name,method,path,body] of [
    ["gameInfo","GET",`/game/queryGameInfo?gameId=${gid}`,null],
    ["userGameInfo","POST","/game/queryUserGameInfo",{mode:1,gameId:gid}],
    ["checkPointer","POST","/checkPointer/getCheckPointer",{gameId:gid,mode:1,currentPointer:1}],
    ["playerCheckPointer","POST","/checkPointer/getPlayerCheckPointer",{gameId:gid,mode:1}],
    ["levelSetting","GET",`/game/queryGameLevelSetting?gameId=${gid}`,null],
  ]){
    try{
      const rr=await fetch(B+path,{method,headers:H,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(45000)});
      const t=await rr.text();
      out[gid][name]={status:rr.status,body:t.slice(0,4000)};
      console.log(gid,name,rr.status,t.slice(0,220).replace(/\s+/g," "));
    }catch(e){ console.log(gid,name,"ERR",String(e.message).slice(0,60)); out[gid][name]={err:String(e.message)}; }
  }
}
writeFileSync("evidence/90-diff/online-apis.json",JSON.stringify(out,null,1));
