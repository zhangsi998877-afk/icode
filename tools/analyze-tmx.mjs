import fs from "node:fs";
const xml = fs.readFileSync(process.argv[2] || "tools/lib/stage_2224.tmx","utf8");
const MAPTAG = {START_TAG:100, ROLE:{8:"BACK",9:"RIGHT",10:"LEFT",11:"FRONT"}, AIR_SHIP:{12:"BACK",13:"RIGHT",14:"LEFT",15:"FRONT"},
  AIR_SHIP_GREEN:{41:"RIGHT",42:"BACK",43:"LEFT",44:"FRONT"}, FLYER:{31:"LEFT",32:"RIGHT",33:"BACK",34:"FRONT",35:"QUESTION"},
  PATH:{16:"START",18:"LINE",19:"END"}, ENERGY:{1:"NORMAL",28:"2",51:"51",52:"52",53:"53",54:"54",55:"55",56:"56",57:"57",58:"58",59:"59",60:"60",1200:"1200"},
  ENERGY_GREEN:{45:"NORMAL",46:"2",61:"61",62:"62",63:"63",64:"64",65:"65",66:"66",67:"67",68:"68",69:"69",70:"70",81:"81",161:"161",162:"162",163:"163",164:"164",165:"165",166:"166",167:"167",168:"168",169:"169",170:"170"},
  ENERGY_RED:47, FLOOR_SOLAR:70 };
const tagName = (t) => {
  for (const [k,v] of Object.entries(MAPTAG)) {
    if (typeof v === "number") { if (v===t) return k; }
    else if (v && typeof v === "object") { for (const [kk,vv] of Object.entries(v)) if (Number(kk)===t) return k+"_"+vv; }
  }
  return "tag"+t;
};
// tilesets
const gidTag = new Map();
const tsRe = /<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g;
let m;
while ((m = tsRe.exec(xml))) {
  const attrs = m[1]; const body = m[2];
  const firstgid = Number((attrs.match(/firstgid="(\d+)"/)||[])[1]);
  const name = (attrs.match(/name="([^"]*)"/)||[])[1];
  const tiles = [...body.matchAll(/<tile\s+id="(\d+)"\s*>([\s\S]*?)<\/tile>/g)];
  const gids = [];
  for (const t of tiles) {
    const id = Number(t[1]);
    const pm = t[2].match(/<property\s+name="tag"\s+(?:type="[^"]*"\s+)?value="(-?\d+)"/);
    if (pm) gidTag.set(firstgid+id, {tag:Number(pm[1]), name:tagName(Number(pm[1])), ts:name});
  }
}
// layers
const layerRe = /<layer\b([^>]*)>([\s\S]*?)<\/layer>/g;
const layers = [];
while ((m = layerRe.exec(xml))) {
  const attrs = m[1]; const body = m[2];
  const name = (attrs.match(/name="([^"]*)"/)||[])[1];
  const w = Number((attrs.match(/width="(\d+)"/)||[])[1]);
  const h = Number((attrs.match(/height="(\d+)"/)||[])[1]);
  const offX = Number((attrs.match(/x="(-?\d+)"/)||[])[1]||0);
  const offY = Number((attrs.match(/y="(-?\d+)"/)||[])[1]||0);
  const props = {};
  for (const p of body.matchAll(/<property\s+name="([^"]*)"\s+value="([^"]*)"/g)) props[p[1]]=p[2];
  const dataM = body.match(/<data[^>]*>([\s\S]*?)<\/data>/);
  let gids = [];
  if (dataM) gids = dataM[1].trim().split(/[,\s]+/).filter(Boolean).map(Number);
  layers.push({name,w,h,offX,offY,props,gids});
}
const mapAttrs = xml.match(/<map\b([^>]*)>/)[1];
const tw = Number((mapAttrs.match(/tilewidth="(\d+)"/)||[])[1]);
const th = Number((mapAttrs.match(/tileheight="(\d+)"/)||[])[1]);
const iso = /orientation="isometric"/.test(mapAttrs);
console.log("map tile", tw+"x"+th, "iso", iso, "layers", layers.length);
const isoPos = (x,y)=> iso ? { x:(x-y)*tw/2, y:(x+y)*th/2 } : { x:x*tw, y:y*th };
for (const L of layers) {
  const interesting = [];
  for (let i=0;i<L.gids.length;i++){
    const g = L.gids[i]; if(!g) continue;
    const info = gidTag.get(g);
    if (!info) continue;
    if (/^AIR_SHIP|^ROLE|^FLYER|^PATH|^START/.test(info.name)) interesting.push({x:i%L.w, y:Math.floor(i/L.w), gid:g, tag:info.tag, kind:info.name});
  }
  console.log(`\nlayer "${L.name}" w=${L.w} h=${L.h} off=(${L.offX},${L.offY}) props=${JSON.stringify(L.props)}`);
  console.log("   notable:", interesting.length ? JSON.stringify(interesting) : "(none)");
}
