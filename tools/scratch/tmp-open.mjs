import fs from "node:fs";
for(const g of ["26117711","26137712"]){
  const d=JSON.parse(fs.readFileSync(`ide-live/gameconfig/${g}.json`,"utf8"));
  const data=d.data||d;
  console.log("===",g,"tables:",Object.keys(data).join(", "));
  const sd=data.Mars_StageData||data.StageData||{};
  const keys=Object.keys(sd);
  console.log("  StageData entries:",keys.length);
  const open=keys.filter(k=>sd[k]&&(sd[k].isOpen===1||sd[k].isOpen==="1"));
  console.log("  isOpen=1 count:",open.length,"of",keys.length);
  // the two suspect levels
  for(const lv of (g==="26117711"?[51]:[24])){
    console.log("   L"+lv+" stageData:",JSON.stringify(sd[String(lv)]));
    console.log("   L"+lv+" sheetData:",JSON.stringify((data.Mars_MarsSheetData||{})[String(lv)]));
    console.log("   L"+lv+" sheetData(stage):",JSON.stringify((data.Mars_StageSheetData||data.MarsLevelSheetData||{})[String(lv)]));
  }
  console.log("  sample StageData keys:",keys.slice(0,5).map(k=>k+"="+JSON.stringify(sd[k])).join(" "));
}
