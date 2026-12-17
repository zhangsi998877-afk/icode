# Waits for the parallel sweep lanes to exit, re-measures any track whose report
# carries a stale false positive (the A/B single-sample bug fixed mid-run), then
# prints the catalogue-wide summary. Safe to run more than once.
$ErrorActionPreference = 'Continue'
while (Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'sweep-tracks|sweep-level-render' }) {
  Start-Sleep -Seconds 20
}
Write-Host 'lanes finished; re-measuring tracks that reported a ghost'
$stale = @(Get-ChildItem 'evidence/100-standing-audit' -Directory -Filter 'sweep-*' | ForEach-Object {
  $rpt = Join-Path $_.FullName 'report-all.json'
  if (Test-Path $rpt) {
    $r = Get-Content $rpt -Raw | ConvertFrom-Json
    $bad = @($r.results | Where-Object { $_.issues.Count -gt 0 })
    if ($bad.Count) { [PSCustomObject]@{ game = $_.Name -replace '^sweep-',''; levels = ($bad | ForEach-Object { $_.level }) -join ',' } }
  }
})
foreach ($s in $stale) {
  Write-Host ("  re-running " + $s.game + " levels " + $s.levels)
  & node tools/sweep-level-render.mjs $s.game ($s.levels -replace '\s','')
}
Write-Host '--- final summary ---'
& node tools/summarize-sweeps.mjs
