import { readFileSync, writeFileSync } from "node:fs";
const contract = JSON.parse(readFileSync("D:/kaifa_stu/icode/api-contract.json", "utf8"));
const B = "https://service.icode.org.cn";
const jobs = contract.map((e) => {
  const p = e.path.split("?")[0];
  return { path: e.path, methods: e.methods || ["GET"], callSites: (e.files || []).length };
});
async function probe(j) {
  const url = B + "/" + j.path;
  const t0 = Date.now();
  try {
    const r = await fetch(url, { method: j.methods[0] || "GET", headers: { Origin: "https://c.icode.org.cn", Accept: "application/json" }, signal: AbortSignal.timeout(45000) });
    const txt = await r.text();
    let parsed = null; try { parsed = JSON.parse(txt); } catch {}
    return { ...j, url, http: r.status, ms: Date.now() - t0, exists: !(parsed && parsed.code === 30002), code: parsed ? parsed.code : null, msg: parsed ? parsed.msg : null, bodyHead: txt.slice(0, 700) };
  } catch (e) {
    return { ...j, url, error: String(e.message || e), ms: Date.now() - t0 };
  }
}
const results = [];
const CONC = 7;
for (let i = 0; i < jobs.length; i += CONC) {
  const batch = await Promise.all(jobs.slice(i, i + CONC).map(probe));
  for (const b of batch) {
    results.push(b);
    console.log(String(b.http ?? "ERR").padEnd(5), (b.code ?? "-").toString().padEnd(6), (b.exists === false ? "NO-API" : "OK").padEnd(7), j0(b.path), "|", String(b.msg || b.error || "").slice(0, 46));
  }
}
function j0(s) { return String(s).padEnd(34); }
writeFileSync("D:/kaifa_stu/icode/evidence/19-contract-verification.json", JSON.stringify(results, null, 1));
const noApi = results.filter(r => r.exists === false);
console.log(`\nverified ${results.length} endpoints; NOT-FOUND=${noApi.length}: ${noApi.map(r=>r.path).join(", ")}`);
