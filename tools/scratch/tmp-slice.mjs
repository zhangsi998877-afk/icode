import fs from "node:fs";
const c = fs.readFileSync("tools/lib/modules/MapComponent.js","utf8");
function show(name, len=2600){
  const i = c.indexOf(name);
  console.log("\n===== "+name+" @ "+i+" =====");
  if(i<0){console.log("NOT FOUND");return;}
  console.log(c.slice(i, i+len).replace(/\{key:/g,"\n{key:"));
}
show("_reviseLayerOffset:function", 1800);
show("_initAirShip", 3000);
