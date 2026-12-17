# Starts the local LAN server under the supervisor (auto-restart on crash),
# then opens the training portal in the default browser.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "[错误] 未找到 Node.js。请安装 Node.js 18 及以上版本后重试。" -ForegroundColor Red
    Read-Host "按回车退出"
    exit 1
}

$cfg = Get-Content (Join-Path $root "app\config.json") -Raw | ConvertFrom-Json
$portalPort = $cfg.port
$idePort = $cfg.ide.port

# Same override contract as app/deploy-config.js: environment wins over
# deploy.local.cmd, which wins over app/config.json. Without this the
# launcher would open the wrong URL on a machine that moved off 8080/8081.
$localFile = Join-Path $root "deploy.local.cmd"
$local = @{}
if (Test-Path $localFile) {
    foreach ($line in (Get-Content $localFile)) {
        if ($line -match '^\s*set\s+"?(ICODE_(?:PORT|IDE_PORT|HOST))=(.*?)"?\s*$') {
            $local[$Matches[1].ToUpper()] = $Matches[2].Trim()
        }
    }
}
if ($env:ICODE_PORT) { $portalPort = [int]$env:ICODE_PORT }
elseif ($local["ICODE_PORT"]) { $portalPort = [int]$local["ICODE_PORT"] }
if ($env:ICODE_IDE_PORT) { $idePort = [int]$env:ICODE_IDE_PORT }
elseif ($local["ICODE_IDE_PORT"]) { $idePort = [int]$local["ICODE_IDE_PORT"] }

$url = "http://127.0.0.1:$portalPort/learn_2026/userIndex"

# Already running? Then do not start a second one.
$pidFile = Join-Path $root "app\data\supervisor.pid"
if (Test-Path $pidFile) {
    $oldPid = (Get-Content $pidFile -Raw).Trim()
    if ($oldPid -and (Get-Process -Id $oldPid -ErrorAction SilentlyContinue)) {
        Write-Host ""
        Write-Host "  服务已经在运行中 (pid $oldPid)。" -ForegroundColor Yellow
        Write-Host "  直接用浏览器打开即可；停止请运行 stop.cmd。" -ForegroundColor Yellow
        Read-Host "按回车退出"
        exit 0
    }
}

Write-Host ""
Write-Host "  ============================================================" -ForegroundColor Cyan
Write-Host "   ICode 赛事训练平台 - 本地局域网服务器 (崩溃自动重启)" -ForegroundColor Cyan
Write-Host "  ============================================================" -ForegroundColor Cyan
Write-Host ""

# Open the browser once the server has had time to bind.
Start-Job -ScriptBlock {
    param($u)
    Start-Sleep -Seconds 3
    Start-Process $u
} -ArgumentList $url | Out-Null

& node (Join-Path $root "app\supervisor.js")

Write-Host ""
Write-Host "  服务已停止。" -ForegroundColor DarkGray
Read-Host "按回车退出"
