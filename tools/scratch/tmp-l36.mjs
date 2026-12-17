import fs from "node:fs";
const d0=JSON.parse(fs.readFileSync("ide-live/gameconfig/26117711.json","utf8")); const d=d0.data||d0;
const S=d.Mars_MarsSheetData;
const idx=JSON.parse(fs.readFileSync("tools/lib/stage-support-index.v2.json","utf8"));
for(const lv of [36,35,37]){
  const r=S[String(lv)]; const st=idx["stage_"+r.rawLevel];
  console.log("L"+lv,"raw",r.rawLevel,"bgImg",r.bgImg,"defaultScale",r.defaultScale,"showGrid",r.showGrid,"minStep",r.MinStep);
  console.log("   stage nWalk",st.nWalk,"nShip",st.nShip,"nFlyer",st.nFlyer,"nEnergy",st.nEnergy,"dev",JSON.stringify(st.dev));
}
