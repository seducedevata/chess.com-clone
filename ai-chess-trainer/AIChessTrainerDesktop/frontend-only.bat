@echo off
echo ========================================
echo    Launch Frontend Only
echo ========================================
echo.
echo This will launch ONLY the React Native Windows app
echo (Assumes Metro bundler is already running on port 8083)
echo.

REM Check if Metro is running
netstat -ano | findstr :8083 >nul
if %errorlevel% neq 0 (
    echo ❌ Metro bundler is not running on port 8083!
    echo    Start it first with: npm run metro
    echo.
    pause
    exit /b 1
)

echo ✅ Metro bundler detected on port 8083
echo 🚀 Launching Windows app...
echo.

npm run windows-only