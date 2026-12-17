import { writeFileSync } from "node:fs";
const app = "http://127.0.0.1:8080/learn_2026/userIndex";
const practice = "http://127.0.0.1:8080/practice.html?channel=learn_2026&game=26117711";

const cmd = [
  "@echo off",
  "setlocal",
  "title ICode learn_2026 - local replica",
  "",
  "echo.",
  "echo   Starting the local replica of https://c.icode.org.cn/learn_2026",
  "echo   ---------------------------------------------------------------",
  "echo.",
  "",
  "where node >nul 2>nul",
  "if errorlevel 1 (",
  "  echo   ERROR: Node.js was not found on PATH.",
  "  echo   Install Node.js 18+ and run this file again.",
  "  echo.",
  "  pause",
  "  exit /b 1",
  ")",
  "",
  `start "" "${app}"`,
  `start "" "${practice}"`,
  `node "%~dp0app\\start.js"`,
  "",
  "echo.",
  "echo   Server stopped.",
  "pause",
  "",
].join("\r\n");
writeFileSync("./start.cmd", cmd, "utf8");

const ps1 = [
  "# Starts the local replica, then opens the site and the practice page in the default browser.",
  '$ErrorActionPreference = "Stop"',
  '$root = Split-Path -Parent $MyInvocation.MyCommand.Path',
  `$url  = "${app}"`,
  `$practice = "${practice}"`,
  "",
  "if (-not (Get-Command node -ErrorAction SilentlyContinue)) {",
  '    Write-Host "ERROR: Node.js not found on PATH. Install Node.js 18+." -ForegroundColor Red',
  "    exit 1",
  "}",
  "",
  'Write-Host ""',
  'Write-Host "  ICode learn_2026 - local replica" -ForegroundColor Cyan',
  'Write-Host "  Opening $url" -ForegroundColor DarkGray',
  'Write-Host "  Opening $practice" -ForegroundColor DarkGray',
  "Start-Sleep -Milliseconds 700",
  "& explorer.exe $url",
  "& explorer.exe $practice",
  '& node (Join-Path $root "app" "start.js")',
  "",
].join("\r\n");
writeFileSync("./start.ps1", ps1, "utf8");
console.log("start.cmd / start.ps1 updated to open both pages");
