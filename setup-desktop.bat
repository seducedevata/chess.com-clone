@echo off
title Chess Trainer - Desktop App Setup
echo ========================================
echo Chess Trainer - Setting up Desktop App
echo ========================================
echo.
echo This will create a standalone desktop app using Electron + React
echo No Metro, no React Native - just simple React in a desktop wrapper
echo.

echo Step 1: Installing Electron dependencies...
cd /d "%~dp0\ai-chess-trainer\desktop-electron"
npm install

echo.
echo Step 2: Building React frontend...
cd /d "%~dp0\ai-chess-trainer\frontend"
npm run build

echo.
echo Step 3: Copying React build to Electron...
xcopy /E /I /Y build ..\desktop-electron\build

echo.
echo ========================================
echo Setup Complete!
echo ========================================
echo.
echo To run the desktop app:
echo   - Development: run-desktop-dev.bat
echo   - Production: run-desktop.bat
echo   - Build .exe: build-desktop.bat
echo.
pause
