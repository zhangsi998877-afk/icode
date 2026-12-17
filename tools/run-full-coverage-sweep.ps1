# Chains the full-coverage render sweep.
# Waits for the running sweep to exit, then walks every catalog track that has
# never been pixel-checked. 2400 levels exist; only the 6 headline tracks (720)
# had been swept, and 809 ship-bearing levels sat outside that - which is exactly
# where "some levels still look wrong" was hiding.
$ErrorActionPreference = 'Continue'
$waitPid = $args[0]
if ($waitPid) {
  while (Get-Process -Id $waitPid -ErrorAction SilentlyContinue) { Start-Sleep -Seconds 15 }
}
$audit = Get-Content 'evidence/100-standing-audit/level-support-audit.json' -Raw | ConvertFrom-Json
$done = @('26117701','26117702','26117711','26117712','26117721','26117722')
$todo = @($audit.tracks | Where-Object { $done -notcontains [string]$_.gameId } | ForEach-Object { [string]$_.gameId })
Write-Host ("chained sweep starting, " + $todo.Count + " tracks: " + ($todo -join ' '))
& node tools/sweep-tracks.mjs @todo
Write-Host ("CHAINED SWEEP DONE failed=" + $LASTEXITCODE)
exit $LASTEXITCODE
