import fs from "node:fs";
const t=fs.readFileSync("tools/lib/stage_2224.tmx","utf8");
for(const ts of t.matchAll(/<tileset\b([^>]*)>([\s\S]*?)<\/tileset>/g)){
  const head=ts[1].replace(/\s+/g," ").trim();
  console.log("=== TILESET:",head);
  for(const m of ts[2].matchAll(/<tile\b([^>]*)>([\s\S]*?)<\/tile>/g)){
    const at=m[1].replace(/\s+/g," ").trim();
    const img=/<image\b([^>]*)\/>/.exec(m[2]);
    const tag=/name="tag"\s+value="([^"]*)"/.exec(m[2]);
    console.log("  tile",at, tag?("tag="+tag[1]):"", img?("IMG "+img[1].replace(/\s+/g," ").trim()):"(no image)");
  }
  console.log("  [tileset-level image]", (/<image\b([^>]*)\/>/.exec(ts[2])||[0,"none"])[1]);
}
