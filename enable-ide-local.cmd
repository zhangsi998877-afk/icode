@echo off
setlocal
title Point ide.icode.org.cn at the local replica

net session >nul 2>&1
if errorlevel 1 (
  echo Requesting administrator rights...
  powershell -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b 0
)

set "HOSTSFILE=%SystemRoot%\System32\drivers\etc\hosts"
findstr /C:"# icode-local-replica" "%HOSTSFILE%" >nul 2>&1
if errorlevel 1 (
  echo 127.0.0.1 ide.icode.org.cn # icode-local-replica>>"%HOSTSFILE%"
  echo Added hosts entry: 127.0.0.1 ide.icode.org.cn
) else (
  echo Hosts entry already present.
)

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$p='%~dp0app\config.json'; $c=Get-Content $p -Raw | ConvertFrom-Json; $c.ideAlias.enabled=$true; $j=($c | ConvertTo-Json -Depth 8); [System.IO.File]::WriteAllText($p, $j, (New-Object System.Text.UTF8Encoding $false))"

echo Enabled port-80 alias in app\config.json.
echo.
echo Now run start.cmd. The replica's Enter Game button will open the
echo local 120-level practice page instead of the unreachable external IDE.
echo.
echo Reverse this at any time with disable-ide-local.cmd
echo.
pause
