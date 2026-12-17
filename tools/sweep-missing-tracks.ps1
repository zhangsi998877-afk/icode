# Sweeps the tracks that no lane covered yet, plus a clean re-measurement of
# 25089112 (whose report was clobbered by a subset run).
# Usage: powershell -File tools\sweep-missing-tracks.ps1
$ErrorActionPreference = 'Continue'
$tracks = @('26122801','26122911','26127211','26137701','26137721','25089112')
foreach ($t in $tracks) {
  Write-Host ("=== SWEEP " + $t + " ===")
  & node tools/sweep-level-render.mjs $t
}
Write-Host 'MISSING TRACK SWEEPS DONE'
