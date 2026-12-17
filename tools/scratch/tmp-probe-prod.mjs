import https from "node:https";
const HOST = "111.48.71.70", SNI = "ide.icode.org.cn";
function get(path) {
  return new Promise((res) => {
    const req = https.request({ host: HOST, servername: SNI, path, method: "GET",
      headers: { Host: SNI, "User-Agent": "Mozilla/5.0" }, rejectUnauthorized: false, timeout: 30000 }, (r) => {
      const chunks = []; r.on("data", c => chunks.push(c));
      r.on("end", () => res({ status: r.statusCode, body: Buffer.concat(chunks) }));
    });
    req.on("error", e => res({ status: "ERR", body: Buffer.from(e.message) }));
    req.on("timeout", () => { req.destroy(new Error("timeout")); });
    req.end();
  });
}
const probes = [
  ["import json (spine)", "/static/game/res/import/e1/e150905d-dba7-4471-a94d-7640c2d5d55a.json"],
  ["raw json (spine)",   "/static/game/res/raw-assets/e1/e150905d-dba7-4471-a94d-7640c2d5d55a.json"],
  ["import json (bg)",   "/static/game/res/import/2d/2df2218c-5b4d-4679-9f01-414ba60e75da.json"],
  ["raw jpg (bg)",       "/static/game/res/raw-assets/2d/2df2218c-5b4d-4679-9f01-414ba60e75da.jpg"],
  ["import json (plist)","/static/game/res/import/a4/a49ef622-c8be-4623-8c84-23122c1ed93b.json"],
  ["raw plist",          "/static/game/res/raw-assets/a4/a49ef622-c8be-4623-8c84-23122c1ed93b.plist"],
  ["raw atlas",          "/static/game/res/raw-assets/d8/d8542ad2-e64c-4ec8-884e-9cc8a6ddb6f1.atlas"],
];
for (const [label, p] of probes) {
  const r = await get(p);
  console.log(label.padEnd(20), r.status, "bytes", r.body.length, "|", r.body.toString("utf8").slice(0,90).replace(/\s+/g," "));
}
