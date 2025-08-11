@echo off
title Chess Trainer - Run Desktop App
echo ========================================
echo Chess Trainer - Running Desktop App
echo ========================================
echo.
echo Starting standalone desktop app...
echo No servers needed - everything is bundled!
echo.

cd /d "%~dp0\ai-chess-trainer\desktop-electron"
npm run start

echo.
echo App closed.
pause
