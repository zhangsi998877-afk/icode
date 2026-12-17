import fs from "node:fs"; import path from "node:path";
// find Spine skeleton data + atlas in the local mirror
const root="ide-live/mirror/ide/static/game/res";
const found=[];
function walk(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(/\.json$/.test(e.name)){const t=fs.readFileSync(p,"utf8");if(/"skeleton"|"spine"|"atlas"|"textures"/.test(t)||/"sp\."/.test(t)){found.push([p,fs.statSync(p).size]);}}}}
try{walk(root);}catch(e){console.log("err",e.message);}
console.log("spine-ish json count:", found.length);
for(const [p,s] of found.slice(0,20)) console.log(" ", s, p);
