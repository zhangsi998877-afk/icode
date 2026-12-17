$env:ICODE_ACCT='13800000003'
$env:ICODE_PW='IcodeDemo2026'
$env:ICODE_USERID='9000003'
$tracks = @(@('0','26117701'),@('0','26117702'),@('1','26117711'),@('1','26117712'),@('2','26117721'),@('2','26117722'))
$fail = 0
foreach ($t in $tracks) {
  Write-Host ("=== offline mode=" + $t[0] + " game=" + $t[1] + " ===")
  & node tools/verify-offline.mjs $t[0] $t[1] '1,2,60,120'
  if ($LASTEXITCODE -ne 0) { $fail++ }
}
Write-Host ("OFFLINE_ALL_DONE failedTracks=" + $fail)
