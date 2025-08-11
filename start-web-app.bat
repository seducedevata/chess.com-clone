@echo off
title Chess Trainer - Web App
echo ========================================
echo Chess Trainer - Starting Web App
echo ========================================
echo.
echo Starting backend API server...
echo Backend will be at: http://localhost:8001
echo.
start "Backend" cmd /k "cd /d "%~dp0\ai-chess-trainer\backend" && python -m app.main"

echo Waiting for backend to start...
timeout /t 3 /nobreak > nul

echo.
echo Starting React frontend...
echo Frontend will be at: http://localhost:3000
echo.
start "Frontend" cmd /k "cd /d "%~dp0\ai-chess-trainer\frontend" && npm start"

echo.
echo ========================================
echo Web app will open automatically in your browser
echo Backend API: http://localhost:8001
echo Frontend: http://localhost:3000
echo ========================================
echo.
echo Press any key to close this window...
pause > nul
