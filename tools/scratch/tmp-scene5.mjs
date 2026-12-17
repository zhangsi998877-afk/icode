import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/0e/0e481d199.json","utf8"));
for (const [k,v] of Object.entries(j)) {
  if (Array.isArray(v) && v.some(o=>o && o.__type__==="cc.Scene")) {
    console.log("KEY", k, "objects", v.length);
    for (let i=0;i<v.length;i++) {
      const o=v[i]; if(!o) continue;
      const comps = (o._components||[]).map(c=>{ const ci=c.__id__; const cc2=v[ci]; return ci+":"+(cc2&&cc2.__type__)+"["+(cc2&&cc2._N$skeletonData?JSON.stringify(cc2._N$skeletonData):"")+"]"; }).join(" ");
      console.log(" ", String(i).padStart(2), o.__type__, JSON.stringify(o._name), comps ? "| "+comps : "");
    }
  }
}
