@echo off
title Chess Trainer - Backend and Frontend Logs
color 0A

echo ========================================
echo Chess Trainer - Starting with Logs
echo ========================================
echo.
echo This terminal will stay alive to show all logs
echo You can copy-paste any errors from here
echo.
echo Press Ctrl+C to stop all services
echo ========================================
echo.

REM Start the application with verbose logging
npm run start-verbose

echo.
echo ========================================
echo Application stopped or encountered an error
echo ========================================
echo.
echo Check the logs above for any errors
echo Press any key to close this window...
pause >nul
