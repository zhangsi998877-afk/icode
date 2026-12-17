import fs from "node:fs";
const j=JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/50/50e1e2e2-cdbe-4920-baca-1e945212899d.json","utf8"));
const xml=j.tmxXmlStr;
console.log("xml length", xml.length);
fs.writeFileSync("tools/lib/stage_2224.tmx", xml);
console.log(xml.slice(0, 3000));
