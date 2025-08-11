@echo off
echo ========================================
echo    Clean Start (Auto Port Cleanup)
echo ========================================
echo.
echo This will:
echo 1. Kill any processes on ports 8083 and 8000
echo 2. Start Metro bundler + Windows app fresh
echo.

echo 🧹 Cleaning up ports...
npm run kill-ports

echo 🚀 Starting fresh...
npm start