@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 22.15 or newer from https://nodejs.org/ & pause & exit /b 1)
node src\index.js setup
pause
