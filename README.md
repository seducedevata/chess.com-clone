# AI Chess Trainer - Unified System

A unified development environment for the AI Chess Trainer desktop application.

## Quick Start

1. **Initial Setup** (run once):
   ```bash
   setup.bat
   ```
   Or manually:
   ```bash
   npm run setup
   ```

2. **Start the Application**:
   ```bash
   npm start
   ```
   This will start both the backend server and the React Native Windows app.

## Available Commands

- `npm start` - Start both backend and React Native metro server (development mode)
- `npm run build` - Build and start the full Windows app (production mode)
- `npm run backend` - Start only the backend server
- `npm run frontend` - Build and start only the React Native Windows app
- `npm run frontend:dev` - Start only the React Native metro server
- `npm run setup` - Install all dependencies
- `npm run test` - Run React Native tests
- `npm run clean` - Clean React Native cache
- `npm run fix-sdk` - Clean cache and reinstall dependencies (fixes SDK issues)

## Project Structure

```
chess.com/
├── ai-chess-trainer/
│   ├── backend/                 # Python FastAPI server
│   └── AIChessTrainerDesktop/   # React Native Windows app
├── package.json                 # Unified scripts and dependencies
├── setup.bat                    # Windows setup script
└── README.md                    # This file
```

## Development Workflow

### Quick Development (Recommended)
1. Run `npm start` from the root directory
2. The backend will start on `http://localhost:8000`
3. The React Native metro server will start for development
4. Open another terminal and run the Windows app manually when needed

### Full Production Build
1. Run `npm run build` to build and launch the complete Windows app
2. This requires Windows SDK and may need `npm run fix-sdk` if there are issues

### Troubleshooting SDK Issues
If you get Windows SDK build errors:
1. Run `npm run fix-sdk` to clean and reinstall
2. Or manually: `npm run clean` then `cd ai-chess-trainer/AIChessTrainerDesktop && npm install`

## Requirements

- **Python 3.8+** with pip
- **Node.js 18+** with npm
- **Windows 10/11** (for React Native Windows)
- **Visual Studio Build Tools** (for native Windows components)

## Troubleshooting

- If the app fails to start, run `npm run clean` and try again
- For backend issues, check that Python dependencies are installed: `cd ai-chess-trainer/backend && pip install -r requirements.txt`
- For React Native issues, ensure Windows development environment is set up properly