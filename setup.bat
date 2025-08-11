@echo off
echo Setting up AI Chess Trainer...
echo.

echo Installing root dependencies...
call npm install
echo.

echo Installing backend dependencies...
cd ai-chess-trainer\backend
call pip install -r requirements.txt
cd ..\..
echo.

echo Installing React Native dependencies...
cd ai-chess-trainer\AIChessTrainerDesktop
call npm install
cd ..\..
echo.

echo Setup complete! You can now run:
echo   npm start    - Start both backend and React Native app
echo   npm run dev  - Start backend and React Native metro server
echo.
pause