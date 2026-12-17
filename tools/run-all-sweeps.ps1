$env:ICODE_ACCT='13800000003'
$env:ICODE_PW='IcodeDemo2026'
$tracks = @(@('0','26117701'),@('0','26117702'),@('1','26117711'),@('1','26117712'),@('2','26117721'),@('2','26117722'))
$fail = 0
foreach ($t in $tracks) {
  Write-Host ("=== sweep mode=" + $t[0] + " game=" + $t[1] + " ===")
  & node tools/verify-levels.mjs $t[0] $t[1] 1 120 "--shots=1,40,80,120"
  if ($LASTEXITCODE -ne 0) { $fail++ }
}
Write-Host ("SWEEP_DONE failedTracks=" + $fail)
