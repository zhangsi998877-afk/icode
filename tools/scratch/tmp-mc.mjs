import fs from "node:fs";
const t=fs.readFileSync("tools/lib/modules/MapComponent.pretty.txt","utf8");
const i=t.indexOf("MAP_ITEM_WALK_HIGH&&");
console.log("idx",i);
console.log(t.slice(i, i+4500));
