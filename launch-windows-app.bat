@echo off
echo Launching Windows App...
echo.
echo Make sure you have already started the backend and metro server with: npm start
echo.
pause

cd ai-chess-trainer\AIChessTrainerDesktop
echo Starting Windows app build...
npx @react-native-community/cli run-windows

pause