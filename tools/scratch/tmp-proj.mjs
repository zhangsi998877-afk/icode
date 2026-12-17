import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
for (const k of ["Spaceship","SpaceShip","\"flyer\"","tag"]) {
  const idxs=[]; let i=-1; while((i=s.indexOf(k,i+1))>=0 && idxs.length<4) idxs.push(i);
  for (const i of idxs) console.log("==",k,"@",i,"\n",JSON.stringify(s.slice(Math.max(0,i-400),i+400)),"\n");
}
