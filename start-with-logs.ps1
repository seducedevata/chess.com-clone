# Chess Trainer - Enhanced Logging PowerShell Script
Write-Host "========================================" -ForegroundColor Green
Write-Host "Chess Trainer - Enhanced Logging Mode" -ForegroundColor Green  
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Starting Chess Trainer with verbose logging..." -ForegroundColor Yellow
Write-Host "Backend: FastAPI with debug logging" -ForegroundColor Cyan
Write-Host "Frontend: React Native Windows with verbose output" -ForegroundColor Cyan
Write-Host ""
Write-Host "All logs will appear in this terminal" -ForegroundColor White
Write-Host "You can copy-paste any errors or logs from here" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop all services" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

# Set environment variables for enhanced logging
$env:PYTHONPATH = "$PWD\ai-chess-trainer\backend"
$env:DEBUG = "1"
$env:LOG_LEVEL = "DEBUG"

try {
    # Start the application with verbose logging
    npm run start-verbose
} catch {
    Write-Host "Error occurred: $($_.Exception.Message)" -ForegroundColor Red
} finally {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Green
    Write-Host "Application stopped" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "Check the logs above for any errors" -ForegroundColor White
    Write-Host "Press any key to close this window..." -ForegroundColor Gray
    $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown") | Out-Null
}
