
@echo off
setlocal
title FR4GMENT - by PH4N70M

cd /d "%~dp0FR4GMENT-v0.1.0"

echo ======================================
echo           FR4GMENT
echo          by PH4N70M
echo ======================================
echo.

where node >nul 2>nul

if errorlevel 1 (
    echo Node.js is not installed.
    echo Download Node.js 22.15 or newer from:
    echo https://nodejs.org/
    pause
    exit /b 1
)

node -e "const [major,minor]=process.versions.node.split('.').map(Number);process.exit(major>22||(major===22&&minor>=15)?0:1)"

if errorlevel 1 (
    echo Your Node.js version is outdated.
    echo Node.js 22.15 or newer is required.
    pause
    exit /b 1
)

echo Starting FR4GMENT...
echo.

node src/dashboard.js --open

echo.
echo FR4GMENT has stopped.
pause
