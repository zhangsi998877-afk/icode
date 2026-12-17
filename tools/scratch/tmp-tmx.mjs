import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/50/50e1e2e2-cdbe-4920-baca-1e945212899d.json","utf8"));
console.log("textures", JSON.stringify(j.textures), "names", JSON.stringify(j.textureNames));
const x = j.tmxXmlStr;
console.log("--- tilesets:");
for (const m of x.matchAll(/<tileset[^>]*name="([^"]+)"[^>]*>[\s\S]*?<image source="([^"]+)"[^>]*>/g)) console.log(" ", m[1], "->", m[2]);
console.log("--- layers:");
for (const m of x.matchAll(/<layer[^>]*name="([^"]*)"|<objectgroup[^>]*name="([^"]*)"/g)) console.log(" ", m[1] || m[2]);
console.log("--- objectgroup blocks:");
for (const m of x.matchAll(/<objectgroup[^>]*name="([^"]*)"[\s\S]*?<\/objectgroup>/g)) {
  console.log(" GROUP", m[1], "len", m[0].length);
  console.log(m[0].slice(0, 3000));
}
