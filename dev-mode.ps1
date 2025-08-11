# Chess Trainer - Hot Reload Development Mode
# Ensures proper hot reload functionality with persistent logging

Write-Host "========================================" -ForegroundColor Green
Write-Host "Chess Trainer - Hot Reload Dev Mode" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Hot Reload Features:" -ForegroundColor Yellow
Write-Host "✓ Backend auto-restarts on Python file changes" -ForegroundColor Green
Write-Host "✓ Frontend hot reload on React Native changes" -ForegroundColor Green
Write-Host "✓ Metro bundler stays alive for continuous bundling" -ForegroundColor Green
Write-Host "✓ Persistent logging for easy debugging" -ForegroundColor Green
Write-Host ""
Write-Host "Services:" -ForegroundColor Yellow
Write-Host "- Backend API: http://localhost:8001 (FastAPI with --reload)" -ForegroundColor Cyan
Write-Host "- Metro Bundler: http://localhost:8083 (React Native bundler)" -ForegroundColor Cyan
Write-Host "- Windows App: Auto-launches and connects to Metro" -ForegroundColor Cyan
Write-Host ""
Write-Host "Development Tips:" -ForegroundColor Yellow
Write-Host "• Edit Python files in backend/ - server auto-restarts" -ForegroundColor White
Write-Host "• Edit React files in src/ - hot reload updates app" -ForegroundColor White
Write-Host "• Check this terminal for all logs and errors" -ForegroundColor White
Write-Host "• Copy-paste any errors for debugging" -ForegroundColor White
Write-Host ""
Write-Host "Press Ctrl+C to stop all services" -ForegroundColor Red
Write-Host "========================================" -ForegroundColor Green
Write-Host ""

# Set location and environment
Set-Location $PSScriptRoot
$env:DEBUG = "1"
$env:LOG_LEVEL = "DEBUG"

try {
    Write-Host "Starting development services..." -ForegroundColor Green
    # Use the dev script which keeps Metro alive for hot reload
    npm run dev
} catch {
    Write-Host ""
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
} finally {
    Write-Host ""
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host "Development services stopped" -ForegroundColor Yellow
    Write-Host "========================================" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Hot reload was active during this session" -ForegroundColor Cyan
    Write-Host "Check logs above for any errors or issues" -ForegroundColor White
    Write-Host ""
    Write-Host "Press any key to exit..." -ForegroundColor Gray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}
