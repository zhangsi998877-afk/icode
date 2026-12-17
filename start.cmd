@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title ICode 赛事训练平台 - 本地局域网服务器
cd /d "%~dp0"

echo.
echo   ============================================================
echo    ICode 赛事训练平台 - 本地局域网服务器
echo    (崩溃自动重启 / 端口探活 / 单实例 / 后台常驻)
echo   ============================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [错误] 没有找到 Node.js！
  echo   请先安装 Node.js 18 或更高版本: https://nodejs.org
  echo.
  pause
  exit /b 1
)

rem ---------------------------------------------------------------------------
rem 已经在跑？先确认「跑着的那个」是不是磁盘上这份代码。
rem 老师解压覆盖后如果忘了先停服务，旧服务会继续占着端口，旧代码继续对外服务，
rem 而启动脚本还会说「服务已经在运行中」直接退出 —— 看着一切正常，其实跑的是旧版。
rem 这里用内容指纹（app\build-fingerprint.js）比对：代码变了就自动重启。
rem ---------------------------------------------------------------------------
set "RUNPID="
if exist "%~dp0app\data\supervisor.pid" (
  for /f "usebackq delims=" %%p in ("%~dp0app\data\supervisor.pid") do (
    tasklist /FI "PID eq %%p" /NH 2>nul | find "%%p" >nul
    if not errorlevel 1 set "RUNPID=%%p"
  )
)
if defined RUNPID goto :check_stale
goto :start_fresh

:check_stale
set "STALE=UNKNOWN"
rem 注意：这里必须写 "%~dp0." 而不是 "%~dp0"。在 for /f 的反引号命令里，
rem 引号紧挨着结尾的反斜杠会被 cmd 当成转义引号，参数被截断，node 拿不到根目录。
for /f "usebackq delims=" %%s in (`node "%~dp0tools\check-stale.mjs" "%~dp0." 2^>nul`) do set "STALE=%%s"
if /i "!STALE!"=="OK" goto :already_running
echo   [更新] 检测到程序文件已更新 ^(旧服务还在运行^)，正在重启服务 ...
taskkill /PID !RUNPID! /T /F >nul 2>nul
rem 等一下让旧进程把端口释放干净（timeout 在被重定向的 stdin 下会直接报错）
ping -n 3 127.0.0.1 >nul
if exist "%~dp0app\data\supervisor.pid" del /f /q "%~dp0app\data\supervisor.pid" >nul 2>nul
goto :start_fresh

:start_fresh

rem 3 秒后自动打开本机浏览器
start "" /b powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://127.0.0.1:8080/portal'"

rem 以「后台常驻」方式启动守护进程：supervisor 独立于本窗口运行，
rem 关掉这个黑窗口 / 断开远程会话都不会让服务停止。
rem 注意：这里不要把输出重定向到 evidence\server.log —— supervisor 自己负责
rem 给子进程写日志，重定向会和它抢同一个文件句柄（Windows 上直接 EBUSY）。
rem 绝对路径很重要：守护进程靠命令行里的绝对路径判断"这个占用端口的进程是不是
rem 自己这个部署的"。用相对路径的话，换版本时新实例会认不出旧实例，
rem 反而可能把正在上课的服务顶掉。
powershell -NoProfile -Command "Start-Process -FilePath (Get-Command node).Source -ArgumentList '%~dp0app\supervisor.js' -WorkingDirectory '%~dp0' -WindowStyle Hidden"

rem 给守护进程一点时间完成启动并写出地址
ping -n 6 127.0.0.1 >nul

echo.
if exist "%~dp0app\data\urls.txt" type "%~dp0app\data\urls.txt"
echo   [状态] 服务已在后台常驻。关闭本窗口不会停止服务。
echo   [停止] 双击 stop.cmd
echo.
pause
exit /b 0

:already_running
echo   [提示] 服务已经在运行中 ^(pid !RUNPID!^)，下面是学生要用的地址：
echo.
if exist "%~dp0app\data\urls.txt" type "%~dp0app\data\urls.txt"
echo   如需停止，请运行 stop.cmd。
echo.
pause
exit /b 0
