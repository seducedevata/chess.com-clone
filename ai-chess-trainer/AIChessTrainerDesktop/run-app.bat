@echo off
echo Starting AI Chess Trainer Desktop App...
echo.

REM Clean up any existing processes
echo Cleaning up ports...
npm run clean

echo Using smart startup system...
npm run smart-start

pause