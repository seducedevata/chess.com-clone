# AI Chess Trainer - Troubleshooting Guide

## "Failed to load settings" Error

This error occurs when the React Native frontend can't connect to the Python backend server.

### Quick Fix:

1. **Start the backend server first:**
   ```bash
   cd ai-chess-trainer
   # Option 1: Use the batch file
   start-backend.bat
   
   # Option 2: Use npm script
   cd AIChessTrainerDesktop
   npm run start-backend
   ```

2. **Then start the React Native app:**
   ```bash
   cd AIChessTrainerDesktop
   npm run windows
   ```

3. **Or start everything together:**
   ```bash
   cd AIChessTrainerDesktop
   npm run app
   ```

### What's Happening:

- The React Native app tries to connect to `http://localhost:8001`
- If the Python FastAPI backend isn't running, you get "Failed to load settings"
- The app now has better error handling and will work with local settings even if backend is down

### Backend Requirements:

- Python 3.8+
- Virtual environment with dependencies installed
- Stockfish engine (optional, has fallbacks)

### Port Configuration:

- Backend: `http://localhost:8001`
- React Native Metro: `http://localhost:8083`
- If ports are busy, run: `npm run cleanup`

### Settings Behavior:

- **With Backend**: Full functionality, Stockfish analysis, AI hints
- **Without Backend**: Local settings only, limited functionality
- Settings are saved locally and sync with backend when available

### Stockfish Depth Settings:

- **Depth 6-8**: Beginner level (~1500 rating)
- **Depth 10-12**: Intermediate level (~1800 rating) - **RECOMMENDED**
- **Depth 15+**: Advanced/Master level (slower)

For intermediate players, depth 10-12 is perfect and much faster than the original depth 15-25!