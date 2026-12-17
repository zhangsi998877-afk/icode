import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/50/50e1e2e2-cdbe-4920-baca-1e945212899d.json","utf8"));
const x = j.tmxXmlStr;
for (const m of x.matchAll(/<tileset\b[^>]*firstgid="(\d+)"[^>]*name="([^"]+)"[\s\S]*?<\/tileset>/g)) {
  const g = +m[1], n = m[2];
  const tiles = [...m[0].matchAll(/<tile id="(\d+)"[\s\S]*?<property name="tag"[^>]*value="([^"]*)"/g)].map(t=>t[1]+"="+t[2]);
  console.log("tileset", n, "firstgid", g, "tags:", tiles.join(" "));
}
