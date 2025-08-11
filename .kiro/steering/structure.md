# Project Structure

## Root Directory Layout
```
ai-chess-trainer/
├── backend/                    # Python FastAPI server
├── frontend/                   # Original React web app (deprecated)
├── AIChessTrainerDesktop/      # React Native desktop app
└── README.md                   # Project documentation
```

## Backend Structure (`backend/`)
```
backend/
├── app/
│   ├── __init__.py
│   ├── main.py          # FastAPI application entry point
│   ├── models.py        # Pydantic data models
│   ├── puzzle_manager.py # Chess puzzle logic and management
│   └── llm_client.py    # AI hint generation client
├── tests/               # Backend test files
├── requirements.txt     # Python dependencies
├── .env.example        # Environment configuration template
└── venv/               # Virtual environment (local only)
```

## React Native Structure (`AIChessTrainerDesktop/`)
```
AIChessTrainerDesktop/
├── src/
│   ├── components/      # React Native components
│   ├── context/         # React context providers
│   └── services/        # API service functions
├── windows/             # Windows-specific native code
├── App.tsx             # Main React Native application
├── package.json        # Node.js dependencies and scripts
└── metro.config.js     # Metro bundler configuration
```

## Key Architecture Patterns

### Backend Organization
- **main.py**: FastAPI app initialization, CORS setup, route definitions
- **models.py**: Pydantic models for request/response validation
- **puzzle_manager.py**: Chess logic, puzzle generation, Stockfish integration
- **llm_client.py**: LLM communication for AI hints

### React Native Organization
- **components/**: Native UI components (ChessBoard, GameStats, Timer, HintButton)
- **context/**: React context for global state management
- **services/**: API communication layer with axios
- **windows/**: Platform-specific Windows native code

### API Endpoints Structure
- `GET /get_puzzle` - Retrieve puzzles by difficulty
- `POST /submit_move` - Move validation and scoring
- `POST /get_hint` - AI-generated hints
- `POST /start_game` - Game session management
- `GET /stats/{user_id}` - User statistics

## File Naming Conventions
- **Backend**: Snake_case for Python files (`puzzle_manager.py`)
- **React Native**: PascalCase for components (`ChessBoard.js`), camelCase for utilities
- **API**: RESTful naming with underscores (`get_puzzle`, `submit_move`)
- **Native Code**: Platform-specific conventions (Windows C++)

## Configuration Files
- **Backend**: `.env` for environment variables, `requirements.txt` for dependencies
- **React Native**: `package.json` for dependencies, `metro.config.js` for bundling
- **Windows**: `.sln` and `.vcxproj` files for native Windows build

## Development Workflow
- **Production**: `npm run app` starts backend + native Windows app
- **Development**: Can run services independently
  - Backend: `cd backend && python -m app.main` (port 8000)
  - React Native: `cd AIChessTrainerDesktop && npm run dev`
- Shared data models defined in backend Pydantic schemas
- Native app communicates with local backend via HTTP
- True desktop experience with native Windows UI components