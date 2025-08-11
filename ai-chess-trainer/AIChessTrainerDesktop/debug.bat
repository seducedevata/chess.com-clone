@echo off
echo ========================================
echo    AI Chess Trainer - Debug Mode
echo ========================================
echo.
echo All logs will appear in this terminal window
echo Press Ctrl+C to stop the application
echo.
echo Starting in debug mode...
echo.

REM Set environment variables for better logging
set DEBUG=*
set NODE_ENV=development

REM Start with verbose logging
npm run dev-verbose