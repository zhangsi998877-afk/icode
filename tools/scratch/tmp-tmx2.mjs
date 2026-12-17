import fs from "node:fs";
const j = JSON.parse(fs.readFileSync("ide-live/mirror/ide/static/game/res/import/50/50e1e2e2-cdbe-4920-baca-1e945212899d.json","utf8"));
const x = j.tmxXmlStr;
// print layer headers with their data
const layers = [...x.matchAll(/<layer\b[^>]*>[\s\S]*?<\/layer>/g)].map(m=>m[0]);
console.log("layer count", layers.length);
for (const L of layers) {
  const name = (L.match(/name="([^"]*)"/)||[])[1];
  const w = (L.match(/width="(\d+)"/)||[])[1], h=(L.match(/height="(\d+)"/)||[])[1];
  const data = (L.match(/<data[^>]*>([\s\S]*?)<\/data>/)||[])[1] || "";
  const nums = data.split(",").map(s=>parseInt(s.trim())).filter(n=>!isNaN(n));
  const nz = nums.map((n,i)=>[n,i]).filter(([n])=>n!==0);
  console.log("LAYER", name, w+"x"+h, "nonzero:", nz.length, nz.length? "first="+JSON.stringify(nz.slice(0,12)) : "");
}
console.log("\n--- dev objectgroup:");
for (const m of x.matchAll(/<objectgroup[^>]*name="dev"[\s\S]*?<\/objectgroup>/g)) console.log(m[0]);
console.log("\n--- flyers layer header:");
console.log((x.match(/<layer\b[^>]*name="flyers"[^>]*>/)||[""])[0]);
console.log((x.match(/<layer\b[^>]*name="Spaceship"[^>]*>/)||[""])[0]);
