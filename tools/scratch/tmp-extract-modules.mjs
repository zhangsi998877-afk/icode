import fs from "node:fs";
const src = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
const re = /([A-Za-z0-9_$]+):\[function\(e,t,n\)\{/g;
const marks = [];
let m;
while ((m = re.exec(src))) marks.push({name:m[1], start:m.index});
const out = {};
for (let i=0;i<marks.length;i++){
  const s = marks[i].start;
  const e = i+1<marks.length ? marks[i+1].start : src.length;
  out[marks[i].name] = src.slice(s, e);
}
fs.mkdirSync("tools/lib/modules",{recursive:true});
for (const [k,v] of Object.entries(out)){
  if(!/^(AirShip|AirShipGreen|MapComponent|MapTag|Global|QiQi|Energy|EnergyGreen|EnergyRed|Flyer|StartTag|TagComtainer|ExtAirShip|Solar|HighGround|MapBG|Ornament|InterfaceGame|AtlasManager|WrapperMap|DefaultConfig|ConfigData|LeapAdventure|ExtQiQI|ExtFlyer|ExtEnergy|ExtSolar)$/.test(k)) continue;
  fs.writeFileSync("tools/lib/modules/"+k+".js", v);
}
console.log("modules extracted:", Object.keys(out).length);
