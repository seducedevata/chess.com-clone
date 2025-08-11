@echo off
title Chess Trainer - Hot Reload Development Mode
color 0A

echo ========================================
echo Chess Trainer - Hot Reload Dev Mode
echo ========================================
echo.
echo This mode ensures hot reload works properly:
echo - Backend: Auto-restarts on Python changes
echo - Frontend: Hot reload on React Native changes  
echo - Metro: Stays alive for continuous bundling
echo.
echo Services:
echo - Backend API: http://localhost:8001
echo - Metro Bundler: http://localhost:8083  
echo - Windows App: Launches automatically
echo.
echo Press Ctrl+C to stop all services
echo ========================================
echo.

REM Change to project directory
cd /d "%~dp0"

REM Start with the dev script that keeps Metro alive
npm run dev

echo.
echo ========================================
echo Development services stopped
echo ========================================
echo.
echo Hot reload was active - check logs above for issues
echo Press any key to exit...
pause >nul
