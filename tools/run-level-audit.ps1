# 关卡画面专项回归：静态普查 + 修复状态 + 实时渲染巡检 + 镜像一致性
#
#   pwsh -File tools\run-level-audit.ps1              # 静态普查 + 修复检查（秒级）
#   pwsh -File tools\run-level-audit.ps1 -Live        # 追加 6 赛道 x 120 关实时巡检（约 25 分钟）
#
# 退出码非 0 表示有真问题。
param([switch]$Live, [string[]]$GameIds = @('26117701','26117702','26117711','26117712','26117721','26117722'))
$ErrorActionPreference = 'Continue'
$fail = 0

Write-Host '=== 1/4 2400 关 Dev 支撑面静态普查 ==='
& node tools/audit-level-standing.mjs
if ($LASTEXITCODE -ne 0) { $fail++ }
$audit = Get-Content 'evidence/100-standing-audit/level-support-audit.json' -Raw | ConvertFrom-Json
Write-Host ("  关卡总数 " + $audit.totalLevels + "，已核查 " + $audit.totalChecked + "，悬空 " + $audit.floating.Count)
if ($audit.floating.Count -gt 0) {
  Write-Host '  !! 仍有 Dev 脚下无地面/飞船/飞船怪的关卡：'
  $audit.floating | ForEach-Object { Write-Host ("     " + $_.track + " 第" + $_.level + "关  " + $_.stage) }
  $fail++
}

Write-Host '=== 2/4 悬空修复状态（幂等） ==='
& node tools/repair-floating-levels.mjs
if ($LASTEXITCODE -ne 0) { $fail++ }
$ledger = Get-Content 'evidence/101-level-repair/repair-ledger.json' -Raw | ConvertFrom-Json
foreach ($r in $ledger.repairs) {
  if ($r.status -eq 'repaired') { Write-Host ("  已修复 " + $r.stage + "（" + $r.cellsFilled + " 格）") }
  else { Write-Host ("  " + $r.stage + " -> " + $r.status) }
}

Write-Host '=== 3/5 关卡修复独立复核（与线上原始字节逐格对比） ==='
& node tools/verify-level-repairs.mjs
if ($LASTEXITCODE -ne 0) { $fail++ }

Write-Host '=== 4/5 镜像逐字节一致性 ==='
& node tools/verify-mirror-parity.mjs
if ($LASTEXITCODE -ne 0) { $fail++ }

if ($Live) {
  Write-Host '=== 5/5 实时渲染巡检（每关 A/B 像素证明飞船真的画出来） ==='
  & node tools/sweep-tracks.mjs @GameIds
  if ($LASTEXITCODE -ne 0) { $fail++ }
  foreach ($g in $GameIds) {
    $rpt = "evidence/100-standing-audit/sweep-$g/report-all.json"
    if (-not (Test-Path $rpt)) { Write-Host ("  !! 缺少巡检报告 " + $rpt); $fail++; continue }
    $r = Get-Content $rpt -Raw | ConvertFrom-Json
    $bad = @($r.results | Where-Object { $_.issues.Count -gt 0 })
    $ships = @($r.results | Where-Object { $_.expectShip -gt 0 })
    $ghost = @($ships | Where-Object { $_.shipPixels -le 0 })
    Write-Host ("  " + $g + "：关卡 " + $r.levels + "，含飞船关 " + $ships.Count + "，飞船不可见 " + $ghost.Count + "，有问题 " + $bad.Count)
    if ($ghost.Count -gt 0) { $fail++ }
  }
  foreach ($g in $GameIds) {
    $dir = "evidence/100-standing-audit/sweep-$g"
    if (Test-Path $dir) { & node tools/build-contact-sheet.mjs $dir 10 168 'all-' }
  }
} else {
  Write-Host '=== 5/5 实时渲染巡检：跳过（加 -Live 开启，约 25 分钟） ==='
}

Write-Host ("LEVEL_AUDIT_DONE failed=" + $fail)
exit $fail
