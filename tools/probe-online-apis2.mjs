import crypto from "node:crypto";
const md5=(v)=>crypto.createHash("md5").update(v).digest("hex");
const B="https://service.icode.org.cn";
const r=await fetch(B+"/user/userLogin",{method:"POST",headers:{"content-type":"application/x-www-form-urlencoded",Origin:"https://c.icode.org.cn"},body:new URLSearchParams({email:process.env.ICODE_ACCT,password:md5(process.env.ICODE_PW)}).toString()});
const lines=r.headers.getSetCookie?r.headers.getSetCookie():[r.headers.get("set-cookie")];
const jar=[];
for(const line of lines){ const first=line.split(";")[0]; const i=first.indexOf("="); if(i<1) continue;
  const dom=/Domain=([^;]+)/i.exec(line); jar.push(`${dom?dom[1]:"service.icode.org.cn"}=${first.slice(i+1)}`); }
const cookie=jar.join("; ");
const H={"content-type":"application/json",Origin:"https://c.icode.org.cn",Cookie:cookie,Accept:"application/json"};
for(const gid of [26117712]){
  for(const [name,method,path,body] of [
    ["gameInfo","GET",`/game/queryGameInfo?gameId=${gid}`,null],
    ["userGameInfo","POST","/game/queryUserGameInfo",{mode:1,gameId:gid}],
    ["checkPointer","POST","/checkPointer/getCheckPointer",{gameId:gid,mode:1,currentPointer:1}],
    ["playerCheckPointer","POST","/checkPointer/getPlayerCheckPointer",{gameId:gid,mode:1}],
  ]){
    const rr=await fetch(B+path,{method,headers:H,body:body?JSON.stringify(body):undefined});
    const t=await rr.text();
    console.log("###",gid,name,rr.status);
    console.log(t.length>3000? t.slice(0,3000)+" ...[TRUNC len="+t.length+"]" : t);
    console.log();
  }
}
