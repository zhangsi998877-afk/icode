@echo off
setlocal
title Remove the local ide.icode.org.cn hosts entry

net session >nul 2>&1
if errorlevel 1 (
  echo Requesting administrator rights...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b 0
)

set "HOSTSFILE=%SystemRoot%\System32\drivers\etc\hosts"
findstr /C:"# icode-local-replica" "%HOSTSFILE%" >nul 2>&1
if errorlevel 1 (
  echo No hosts entry to remove.
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -Command ^
    "$f='%HOSTSFILE%'; (Get-Content $f) | Where-Object { $_ -notlike '*# icode-local-replica*' } | Set-Content $f -Encoding ASCII"
  echo Removed hosts entry.
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$p='%~dp0app\config.json'; $c=Get-Content $p -Raw | ConvertFrom-Json; $c.ideAlias.enabled=$false; $j=($c | ConvertTo-Json -Depth 8); [System.IO.File]::WriteAllText($p, $j, (New-Object System.Text.UTF8Encoding $false))"

echo Disabled port-80 alias in app\config.json.
pause
