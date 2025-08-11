@echo off
echo ========================================
echo    AI Chess Trainer - Quick Start
echo ========================================
echo.
echo Starting backend and launching app (no rebuild)...
echo.

REM Check if app exists
if exist "windows\x64\Debug\AIChessTrainerDesktop\AIChessTrainerDesktop.exe" (
    npm run fast
) else (
    echo App not built yet! Run 'start.bat' first to build the app.
    echo.
    pause
)