$ErrorActionPreference = "Continue"
Set-Location D:\kaifa_stu\icode
$log = "evidence\121-visual-proof.log"
"=== visual proof start $(Get-Date -Format o) ===" | Out-File $log -Encoding utf8
foreach ($line in (Get-Content .probe\ship-sample.txt)) {
  $parts = $line -split ":"
  $g = $parts[0]; $lv = $parts[1]
  "--- $g L$lv $(Get-Date -Format o) ---" | Out-File $log -Append -Encoding utf8
  & node tools\verify-ship-visual.mjs $g $lv 2>&1 | Out-File $log -Append -Encoding utf8
}
"=== visual proof done $(Get-Date -Format o) ===" | Out-File $log -Append -Encoding utf8
