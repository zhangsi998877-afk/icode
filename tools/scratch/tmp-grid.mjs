import fs from "node:fs";
import path from "node:path";
const t=fs.readFileSync("tools/lib/stage_2224.tmx","utf8");
const gid2tag=new Map();
for(const ts of t.matchAll(/<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g)){
  const base=+(/firstgid="(\d+)"/.exec(ts[1])||[0,1])[1];
  for(const m of ts[2].matchAll(/<tile\b([^>]*)>([\s\S]*?)<\/tile>/g)){
    const id=+(/id="(\d+)"/.exec(m[1])||[0,-1])[1];
    const tag=/name="tag"\s+value="(-?\d+)"/.exec(m[2]);
    if(id>=0&&tag) gid2tag.set(base+id,+tag[1]);
  }
}
const TAGS=JSON.parse(fs.readFileSync("tools/lib/tag-constants.json","utf8"));
const T=Object.fromEntries(Object.entries(TAGS).map(([k,v])=>[v,k]));
const grids={};
for(const m of t.matchAll(/<layer\b([^>]*)>([\s\S]*?)<\/layer>/g)){
  const name=(/name="([^"]*)"/.exec(m[1])||[])[1];
  const d=/<data[^>]*>([\s\S]*?)<\/data>/.exec(m[2]);
  if(!d) continue;
  grids[name]=d[1].split(",").map(s=>+s.trim());
}
const W=20,H=20;
for(const name of ["ground_1","ground_b1","ground_b100","dev","Spaceship","flyers","energy"]){
  const g=grids[name]; if(!g){console.log("### "+name+": (no data)");continue;}
  console.log("### "+name);
  for(let y=0;y<H;y++){
    let row="";
    for(let x=0;x<W;x++){ const gid=g[y*W+x]; if(!gid){row+=" .";continue;}
      const tag=gid2tag.get(gid);
      row += tag!==undefined ? (" "+String(tag).padStart(3)) : (" G"+String(gid).padStart(3));
    }
    console.log(String(y).padStart(2)+row);
  }
  console.log("");
}
console.log("gid->tag sample:",[...gid2tag.entries()].slice(0,8).map(([g,v])=>g+"="+(T[v]||v)).join(" "));
