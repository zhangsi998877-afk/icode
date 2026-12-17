$ErrorActionPreference = "Continue"
Set-Location D:\kaifa_stu\icode
$log = "evidence\121-resweep.log"
"=== resweep start $(Get-Date -Format o) ===" | Out-File $log -Encoding utf8
foreach ($g in @("25089112","26116611")) {
  "--- sweep $g $(Get-Date -Format o) ---" | Out-File $log -Append -Encoding utf8
  & node tools\sweep-level-render.mjs $g 2>&1 | Out-File $log -Append -Encoding utf8
  "--- end $g exit=$LASTEXITCODE $(Get-Date -Format o) ---" | Out-File $log -Append -Encoding utf8
}
"=== resweep done $(Get-Date -Format o) ===" | Out-File $log -Append -Encoding utf8
