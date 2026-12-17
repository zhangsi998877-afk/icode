import fs from "node:fs";
const j=JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/50/50e1e2e2-cdbe-4920-baca-1e945212899d.json","utf8"));
console.log("top keys:", Object.keys(j));
console.log("type:", j.__type__, "name:", j._name);
const layers = j.layers || j._layers || (j.tmx && j.tmx.layers);
console.log("layers:", (layers||[]).map(l=>({name:l.name, w:l.width, h:l.height, type:l.type, keys:Object.keys(l).join(",")})));
console.log("tilesets:", JSON.stringify(j.tilesets||j._tilesets||(j.tmx&&j.tmx.tilesets)).slice(0,1500));
