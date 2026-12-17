// Run tools/verify-level-panels.mjs across EVERY track in the catalogue and
// collect the verdicts. A single track proves nothing about "the other levels".
import { spawn } from "node:child_process";
import fs from "node:fs"; import path from "node:path";

const CONC = Number(process.env.PANEL_CONC || 3);
const catalog = JSON.parse(fs.readFileSync("app/data/catalog.json", "utf8"));
const tracks = catalog.tracks.map(t => ({ gid: t.gameId, name: t.aliasName || t.name }));
const OUT = path.join("evidence", "138-panels-all");
fs.mkdirSync(OUT, { recursive: true });

let cursor = 0; const results = [];
function runOne(t) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, ["tools/verify-level-panels.mjs", t.gid], { stdio: ["ignore", "pipe", "pipe"] });
    let out = "";
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("close", () => {
      const pass = /LEVEL PANELS[^\n]*: PASS/.test(out);
      const counter = (out.match(/counter\s*:\s*(.+)/) || [])[1] || null;
      const ext = (out.match(/external reqs\s*:\s*(.+)/) || [])[1] || null;
      const map = (out.match(/map\s*:\s*(.+)/) || [])[1] || null;
      const results_line = { gid: t.gid, name: t.name, pass, counter, map, external: ext, tail: out.split(/\r?\n/).filter(Boolean).slice(-9) };
      results.push(results_line);
      console.log(`${pass ? "PASS" : "FAIL"} ${t.gid} ${t.name} | counter=${counter} | ext=${ext}`);
      resolve();
    });
  });
}
async function worker() { while (true) { const i = cursor++; if (i >= tracks.length) return; await runOne(tracks[i]); } }
await Promise.all(Array.from({ length: CONC }, worker));
results.sort((a, b) => String(a.gid).localeCompare(String(b.gid)));
const failed = results.filter(r => !r.pass);
const summary = { generatedAt: new Date().toISOString(), tracks: results.length, passed: results.length - failed.length, failed: failed.length, failures: failed, results };
fs.writeFileSync(path.join(OUT, "panels-all.json"), JSON.stringify(summary, null, 1));
console.log(`\nTRACKS ${results.length} PASS ${results.length - failed.length} FAIL ${failed.length}`);
for (const f of failed) console.log("FAIL", f.gid, f.name, "\n" + f.tail.join("\n"));

