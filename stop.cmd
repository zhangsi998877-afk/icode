@echo off
chcp 65001 >nul
setlocal
title 停止 ICode 本地局域网服务器
cd /d "%~dp0"

echo.
echo   正在停止 ICode 本地服务器 ...

if exist "%~dp0app\data\supervisor.pid" (
  for /f "usebackq delims=" %%p in ("%~dp0app\data\supervisor.pid") do (
    echo     停止守护进程 pid %%p ...
    taskkill /PID %%p /T /F >nul 2>nul
  )
  del /f /q "%~dp0app\data\supervisor.pid" >nul 2>nul
)

rem Ports come from app\config.json plus any ICODE_PORT / ICODE_IDE_PORT override, so stopping
rem still works on a machine that moved off 8080/8081. node is already required to run the app.
set "ICODE_PORTS=8080 8081"
for /f "usebackq delims=" %%p in (`node -e "const c=require('./app/config.json');console.log((process.env.ICODE_PORT||c.port)+' '+(process.env.ICODE_IDE_PORT||((c.ide||{}).port)))"`) do set "ICODE_PORTS=%%p"
for %%P in (%ICODE_PORTS%) do (
  for /f "tokens=5" %%p in ('netstat -ano -p tcp ^| findstr "LISTENING" ^| findstr ":%%P "') do (
    echo     释放端口 %%P pid %%p ...
    taskkill /PID %%p /F >nul 2>nul
  )
)

echo.
echo   已停止。
ping -n 3 127.0.0.1 >nul
