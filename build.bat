@echo off
chcp 65001 >nul
title Building Cartridge
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js is not installed.
  echo Download it from https://nodejs.org ^(LTS version^), install it and run this file again.
  pause
  exit /b 1
)

for /f "tokens=1 delims=." %%v in ('node -p "process.versions.node"') do set NODEMAJOR=%%v
if %NODEMAJOR% LSS 22 (
  echo You have Node.js %NODEMAJOR%: version 22 or newer is required.
  echo Download the LTS version from https://nodejs.org and run this file again.
  pause
  exit /b 1
)

echo [1/3] Installing dependencies ^(the first time takes a few minutes^)...
call npm install
if errorlevel 1 goto failed

echo [2/3] Checking that everything works...
call npm test
if errorlevel 1 goto failed

echo [3/3] Building the executable...
call npm run dist
if errorlevel 1 goto failed

echo.
echo Done! You will find the files in the "dist" folder:
echo   Cartridge-portable.exe   ^(runs with a double click, no installation^)
echo   Cartridge-setup.exe      ^(installs the app with a Start Menu shortcut^)
explorer dist
pause
exit /b 0

:failed
echo.
echo Something went wrong. Copy the message above and send it to Claude.
echo If you read "Cannot create symbolic link": turn on Developer Mode
echo ^(Settings - System - For developers^) or right-click build.bat - Run as administrator, then try again.
pause
exit /b 1
