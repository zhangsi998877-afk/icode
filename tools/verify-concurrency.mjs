// Concurrency probe for the classroom case: many students hitting the portal and
// the IDE at the same time. It reports latency percentiles, error counts and -
// most importantly - whether the supervisor had to restart anybody, because a
// load test that quietly restarts the server proves nothing.
import fs from "node:fs";

const BASE = "http://127.0.0.1:8080", IDE = "http://127.0.0.1:8081";
const CONC = Number(process.argv[2] || 40);
const ROUNDS = Number(process.argv[3] || 12);
const paths = [
  [BASE, "/learn_2026/userIndex"],
  [BASE, "/game/queryGameInfo"],
  [IDE, "/"],
  [IDE, "/static/game/res/import/4a/4ac7f2b5-f2f8-4fee-ad62-d2112ad4f7d4.json"],
  [IDE, "/static/game/res/raw-assets/d8/d801afd8-1f65-4ab2-83c2-56a2efc0f363.png"],
  [IDE, "/GameConfig/26117711.json"],
];

function supPid() { try { return Number(String(fs.readFileSync("app/data/supervisor.pid", "utf8")).trim()); } catch { return 0; } }
// wmic is gone on current Windows, and asking the OS which node.exe is the
// server costs a PowerShell spawn per probe. The server prints one banner per
// child start into server.log, so counting banners detects a restart exactly.
function childStarts() {
  try {
    const t = fs.readFileSync("evidence/server.log", "utf8");
    return (t.match(/ICode learn_2026 - local replica/g) || []).length;
  } catch { return 0; }
}
const before = { sup: supPid(), child: childStarts() };

const results = [];
let issued = 0;
async function worker(id) {
  for (let r = 0; r < ROUNDS; r++) {
    const [base, p] = paths[(id + r) % paths.length];
    const t0 = process.hrtime.bigint();
    try {
      const res = await fetch(base + p, { signal: AbortSignal.timeout(20000) });
      await res.arrayBuffer();
      const ms = Number(process.hrtime.bigint() - t0) / 1e6;
      results.push({ path: p, status: res.status, ms });
    } catch (e) {
      const ms = Number(process.hrtime.bigint() - t0) / 1e6;
      results.push({ path: p, status: 0, ms, err: String(e.message || e) });
    }
    issued++;
  }
}

const t0 = Date.now();
await Promise.all(Array.from({ length: CONC }, (_, i) => worker(i)));
const wall = Date.now() - t0;

const ok = results.filter((r) => r.status >= 200 && r.status < 400);
const bad = results.filter((r) => !(r.status >= 200 && r.status < 400));
const times = ok.map((r) => r.ms).sort((a, b) => a - b);
const pct = (q) => (times.length ? +times[Math.min(times.length - 1, Math.floor(times.length * q))].toFixed(1) : -1);
const byPath = {};
for (const r of results) {
  const k = r.path.replace(/\?.*$/, "");
  byPath[k] = byPath[k] || { n: 0, bad: 0, maxMs: 0 };
  byPath[k].n++;
  if (!(r.status >= 200 && r.status < 400)) byPath[k].bad++;
  if (r.ms > byPath[k].maxMs) byPath[k].maxMs = +r.ms.toFixed(1);
}

const after = { sup: supPid(), child: childStarts() };
const report = {
  generatedAt: new Date().toISOString(), concurrency: CONC, rounds: ROUNDS,
  requests: results.length, ok: ok.length, failed: bad.length,
  wallMs: wall, rps: +(results.length / (wall / 1000)).toFixed(1),
  latencyMs: { p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), max: pct(1) },
  failures: bad.slice(0, 20),
  perPath: byPath,
  supervisor: { pidBefore: before.sup, pidAfter: after.sup, childBefore: before.child, childAfter: after.child,
    restarted: before.child !== after.child },
};
fs.mkdirSync("evidence/114-load", { recursive: true });
fs.writeFileSync("evidence/114-load/load-probe.json", JSON.stringify(report, null, 1));
console.log("concurrency", CONC, "x", ROUNDS, "=", results.length, "requests in", wall, "ms (" + report.rps + " rps)");
console.log("  ok", ok.length, "failed", bad.length);
console.log("  latency ms  p50=" + report.latencyMs.p50, "p90=" + report.latencyMs.p90, "p99=" + report.latencyMs.p99, "max=" + report.latencyMs.max);
for (const [k, v] of Object.entries(byPath)) console.log("   ", v.bad === 0 ? "OK  " : "FAIL", String(v.n).padStart(4), k.slice(0, 70), "max=" + v.maxMs + "ms");
for (const f of bad.slice(0, 5)) console.log("   failure:", f.status, f.path, f.err || "");
console.log("  child starts", before.child, "->", after.child, report.supervisor.restarted ? "RESTARTED (load test invalid)" : "no restart");
console.log(bad.length === 0 && !report.supervisor.restarted ? "LOAD PROBE: PASS" : "LOAD PROBE: ISSUES");

