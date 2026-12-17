import { spawnSync } from "node:child_process";
const tracks = process.argv.slice(2);
for (const g of tracks) {
  console.log("=== SWEEP", g, "===");
  const r = spawnSync(process.execPath, ["tools/sweep-level-render.mjs", g], { stdio: "inherit" });
  if (r.status !== 0) console.log("!! sweep failed for", g, "status", r.status);
}
console.log("ALL TRACK SWEEPS DONE");
