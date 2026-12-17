import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
const i = s.indexOf('cc._RF.push(t,"f2449yvtmBFTLiSbpAbm9sQ","AirShip")');
const j = s.indexOf('cc._RF.pop()', i);
fs.writeFileSync("tools/tmp-airship.js", s.slice(i, j+20));
console.log("len", j-i);
const t = s.slice(i, j+20);
for (const k of ["skeletonData","setAnimation","addAnimation","loadRes","premult","_updateAnim","skeleton"]) {
  let p=-1,n=0;
  while((p=t.indexOf(k,p+1))>=0 && n<4){n++; console.log("==",k,"@",p, JSON.stringify(t.slice(Math.max(0,p-350),p+450))); }
}
