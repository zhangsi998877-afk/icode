import https from "node:https";
import fs from "node:fs";
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
function get(path) {
  return new Promise((res, rej) => {
    const req = https.request({ host: HOST, servername: SNI, path, method: "GET",
      headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 30000 }, (r) => {
      const chunks = []; r.on("data", c => chunks.push(c));
      r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(chunks) }));
    });
    req.on("error", rej); req.on("timeout", () => { req.destroy(new Error("timeout")); });
    req.end();
  });
}
const targets = [
  ["/static/game/res/import/4a/4ac7f2b5-f2f8-4fee-ad62-d2112ad4f7d4.json", "sp/airship_rd/skeleton.json"],
  ["/static/game/res/import/fe/fef42ab4-455b-4662-9f45-8fb69e90d6cd.json", "sp/airship_lu/skeleton.json"],
];
for (const [p, label] of targets) {
  try {
    const r = await get(p);
    console.log(label, "->", r.status, "bytes", r.body.length);
    if (r.status === 200) {
      const j = JSON.parse(r.body.toString("utf8"));
      const sj = j._skeletonJson;
      console.log("   type", j.__type__, "bones", sj.bones?.length, "slots", sj.slots?.length,
        "anims", Object.keys(sj.animations||{}).length, "hash", sj.skeleton?.hash,
        "skins", Object.keys(sj.skins||{}), "atlasLen", (j._atlasText||"").length, "textures", (j.textures||[]).length);
      fs.writeFileSync("tools/tmp-auth-" + label.replace(/[^a-z0-9]/gi,"_") + ".json", r.body);
    } else {
      console.log("   body head:", r.body.toString("utf8").slice(0, 200));
    }
  } catch (e) { console.log(label, "ERR", e.message); }
}
