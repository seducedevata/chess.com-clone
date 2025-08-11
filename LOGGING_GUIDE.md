# ## 🚀 Quick Start Options

### Option 1: Hot Reload Development Mode (Recommended)

**Step 1: Start Backend + Metro Server**
```bash
# Windows Command Prompt or PowerShell
npm run dev
```
This starts:
- ✅ Backend API on http://localhost:8001 (auto-restarts on Python changes)
- ✅ Metro bundler on http://localhost:8083 (stays alive for hot reload)

**Step 2: Launch Windows App** (in a new terminal)
```bash
launch-app.bat
# or manually:
cd ai-chess-trainer/AIChessTrainerDesktop && npm run windows
```

**Features:**
- ✅ Backend auto-restarts on Python file changes
- ✅ Frontend hot reload on React Native changes  
- ✅ Metro bundler stays alive for continuous bundling
- ✅ All logs in one terminal for easy debugging
- ✅ App connects to Metro for live updateselopment & Logging Guide

## � Quick Start Options

### Option 1: Hot Reload Development Mode (Recommended)
For active development with hot reload:
```bash
# Windows Command Prompt
dev-mode.bat

# PowerShell  
.\dev-mode.ps1

# Or directly with npm
npm run dev
```
**Features:**
- ✅ Backend auto-restarts on Python file changes
- ✅ Frontend hot reload on React Native changes  
- ✅ Metro bundler stays alive for continuous bundling
- ✅ All logs in one terminal for easy debugging

### Option 2: Standard Development Mode
For regular development:
```bash
# Windows Command Prompt
start-with-logs.bat

# PowerShell
.\start-with-logs.ps1

# Or directly with npm
npm run start-verbose
```

### Option 3: Debug Mode
For troubleshooting and detailed debugging:
```bash
debug-mode.bat
```

## 📋 Log Features

### Backend Logs Include:
- 🔵 API request details (method, URL, timestamp)
- 🟢 Response status and timing
- 🎯 Puzzle generation details
- 🤖 LLM question generation
- 🚨 Error details with stack traces
- 📝 All logs saved to `chess_trainer.log`

### Frontend Logs Include:
- React Native Windows build output
- Metro bundler details
- JavaScript errors and warnings
- Component lifecycle events

## 🐛 Troubleshooting

### Common Commands:
- `npm run logs` - Alias for verbose mode
- `npm run start` - Regular mode (less verbose)
- `npm run dev` - Development mode with Metro

### Log Files:
- `chess_trainer.log` - Backend API logs
- Terminal output - Real-time logs for copy-paste

### Error Copy-Paste:
1. Run with any verbose option
2. When error occurs, terminal stays open
3. Select and copy error text
4. Paste into issues or debugging tools

## 🎯 What Gets Logged:

- ✅ API requests and responses
- ✅ Puzzle generation steps
- ✅ LLM question generation
- ✅ Chess move validation
- ✅ Frontend build process
- ✅ All errors with full stack traces
- ✅ Performance timing information
