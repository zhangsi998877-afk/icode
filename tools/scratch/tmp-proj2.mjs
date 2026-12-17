import fs from "node:fs";
const s = fs.readFileSync("ide-live/mirror/ide/static/game/src/project.js","utf8");
let i=-1, n=0;
while ((i = s.indexOf("AirShip", i+1)) >= 0 && n < 12) {
  n++;
  console.log("=== AirShip @"+i, JSON.stringify(s.slice(Math.max(0,i-260), i+260)));
}
console.log("\n\n########## initMap");
i=-1; n=0;
while ((i = s.indexOf("initMap", i+1)) >= 0 && n < 4) {
  n++;
  console.log("=== initMap @"+i, JSON.stringify(s.slice(Math.max(0,i-400), i+900)));
}
