@echo off
echo ========================================
echo    AI Chess Trainer Desktop App
echo ========================================
echo.

REM Check if the app was already built
if exist "windows\x64\Debug\AIChessTrainerDesktop\AIChessTrainerDesktop.exe" (
    echo App already built! Starting fast...
    echo.
    echo 1. Starting Python backend server
    echo 2. Launching React Native Windows app (no rebuild)
    echo.
    npm run fast
) else (
    echo First time setup - this will take a few minutes...
    echo.
    echo 1. Starting Python backend server  
    echo 2. Building and launching React Native Windows app
    echo.
    npm start
)