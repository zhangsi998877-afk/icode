import fs from "node:fs";
const S = JSON.parse(fs.readFileSync("tools/tmp-settings.json","utf8"));
console.log("keys:", Object.keys(S));
for (const name of ["map2.png","frame3.png","map/airship1.png","map/airship2.png"]) {
  const hits = [];
  for (const [k,v] of Object.entries(S.rawAssets.assets)) {
    if (v[0] === name) {
      const tok = /^[0-9a-zA-Z+\/]{22}$/.test(k) ? k : S.uuids[+k];
      hits.push({ key:k, type:v[1], tok });
    }
  }
  console.log(name, "->", JSON.stringify(hits));
}
