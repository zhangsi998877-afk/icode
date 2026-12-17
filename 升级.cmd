@echo off
chcp 65001 >nul
setlocal enabledelayedexpansion
title ICode 本地平台 - 原地升级（保留学生数据）
cd /d "%~dp0"

echo.
echo   ============================================================
echo    ICode 本地平台 原地升级
echo    停服务 - 备份学生数据 - 覆盖代码 - 重启 - 校验
echo   ============================================================
echo.
echo   用法 A   新包已经解压覆盖在旧目录里了
echo            两个问题都直接按回车
echo.
echo   用法 B   新包在别的地方
echo            第一个问题填新包目录，第二个问题填旧安装目录
echo.
echo   也可以把新包文件夹直接拖到本文件上
echo.

where node >nul 2>nul
if errorlevel 1 goto :no_node

rem ---- 新版本所在文件夹（留空 = 就在当前目录）----
set "SRCDIR=%~1"
if not defined SRCDIR set /p "SRCDIR=新版本所在文件夹 直接回车表示就在当前目录: "
for /f "tokens=* delims= " %%a in ("!SRCDIR!") do set "SRCDIR=%%a"
if not "!SRCDIR!"=="" goto :src_check
set "SRCDIR=%CD%"
:src_check
if exist "!SRCDIR!\app\supervisor.js" goto :src_ok
rem 用户可能把压缩包解出来的 icode 文件夹也一起报进来了，兼容这一种
if exist "!SRCDIR!\icode\app\supervisor.js" (
  set "SRCDIR=!SRCDIR!\icode"
  goto :src_ok
)
set "SRCDIR=%CD%"
:src_ok

rem ---- 要保留学生数据的旧安装目录（留空 = 当前目录）----
set "DSTDIR=%~2"
if not defined DSTDIR set /p "DSTDIR=要保留学生数据的旧安装目录 直接回车表示当前目录: "
for /f "tokens=* delims= " %%b in ("!DSTDIR!") do set "DSTDIR=%%b"
if not "!DSTDIR!"=="" goto :dst_check
set "DSTDIR=%CD%"
:dst_check
if exist "!DSTDIR!\app\start.js" goto :dst_ok
if exist "!DSTDIR!\icode\app\start.js" (
  set "DSTDIR=!DSTDIR!\icode"
  goto :dst_ok
)
echo.
echo   [错误] "!DSTDIR!" 不是一个 ICode 安装目录（里面找不到 app\start.js）
goto :fail
:dst_ok

rem 去掉结尾的反斜杠，否则命令行里 "C:\path\" 会把右引号吃掉
if "!SRCDIR:~-1!"=="\" set "SRCDIR=!SRCDIR:~0,-1!"
if "!DSTDIR:~-1!"=="\" set "DSTDIR=!DSTDIR:~0,-1!"

echo.
echo   新版本来源  : !SRCDIR!
echo   目标安装目录: !DSTDIR!
echo.

node "%~dp0tools\deploy-update.mjs" --source "!SRCDIR!" --target "!DSTDIR!"

echo.
pause
exit /b 0

:no_node
echo   [错误] 没有找到 Node.js 请先安装 Node.js 18 或更高版本
echo.
pause
exit /b 1

:fail
echo.
pause
exit /b 1
