@echo off
title Chess Trainer - Debug Mode
color 0E

echo ========================================
echo Chess Trainer - Debug Mode with Enhanced Logging
echo ========================================
echo.
echo Backend: Python FastAPI with debug logging
echo Frontend: React Native Windows with verbose output
echo.
echo All errors and logs will appear here
echo You can copy-paste anything you need
echo.
echo Press Ctrl+C to stop all services
echo ========================================
echo.

REM Set environment variables for enhanced logging
set PYTHONPATH=%CD%\ai-chess-trainer\backend
set DEBUG=1
set LOG_LEVEL=DEBUG

REM Start with maximum verbosity
npm run logs

echo.
echo ========================================
echo Debug session ended
echo ========================================
echo.
echo Review the logs above for any issues
echo Terminal will stay open for you to copy logs
echo.
pause
