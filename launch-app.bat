@echo off
title Chess Trainer - Launch Windows App
echo ========================================
echo Chess Trainer - Launching Windows App
echo ========================================
echo.
echo Make sure the Metro server is running first!
echo If not, run: npm run dev
echo.
echo Metro server should be at: http://localhost:8083
echo Backend API should be at: http://localhost:8001
echo.
echo Launching Windows app...
echo ========================================
echo.

cd /d "%~dp0\ai-chess-trainer\AIChessTrainerDesktop"

echo Checking Metro server status...
curl -s http://localhost:8083/status
if %errorlevel% neq 0 (
    echo ERROR: Metro server is not responding at http://localhost:8083
    echo Please make sure to run 'npm run dev' first to start the backend and Metro server
    echo.
    pause
    exit /b 1
)

echo Metro server is running! Launching Windows app...
npx react-native run-windows --no-packager --logging

echo.
echo ========================================
echo App launch completed
echo ========================================
pause
