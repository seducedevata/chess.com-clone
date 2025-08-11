# AI Chess Trainer

An interactive chess puzzle trainer inspired by Chess.com's Puzzle Rush mode, featuring AI-generated hints from local language models.

## 🎯 Features

- **Puzzle Rush Mode**: Solve as many puzzles as possible under time pressure
- **AI-Powered Hints**: Get human-like coaching hints from local LLMs (DeepSeek, Mistral, etc.)
- **Adaptive Difficulty**: Puzzles adjust to your skill level
- **Real-time Scoring**: Track your performance with streaks and leaderboards
- **Interactive Chessboard**: Clean React-based interface with smooth animations
- **Stockfish Integration**: Accurate position evaluation and move validation

## 🏗️ Architecture

### Backend (Python/FastAPI)
- **Framework**: FastAPI with async support
- **Chess Engine**: python-chess + Stockfish
- **AI Integration**: Local LLM via Ollama/OpenAI-compatible API
- **Endpoints**: RESTful API for puzzles, moves, and hints

### Frontend (React)
- **Framework**: React 18 with hooks
- **Chessboard**: react-chessboard for interactive board
- **Styling**: TailwindCSS for modern design
- **Animations**: Framer Motion for smooth UX
- **State**: React hooks for game state management

## 🚀 Quick Start

### Prerequisites
- Python 3.8+
- Node.js 16+
- Stockfish chess engine
- Ollama (for local LLM)

### One-Command Setup

1. **Install dependencies**:
   ```bash
   # Backend dependencies
   cd backend && pip install -r requirements.txt
   
   # Frontend dependencies  
   cd ../frontend && npm install
   ```

2. **Configure environment**:
   ```bash
   cp backend/.env.example backend/.env
   # Edit .env with your configuration
   ```

3. **Install Stockfish**:
   - Download from [Stockfish website](https://stockfishchess.org/download/)
   - Update `STOCKFISH_PATH` in .env

4. **Setup LLM (Ollama)**:
   ```bash
   # Install Ollama
   curl -fsSL https://ollama.ai/install.sh | sh
   
   # Pull Phi model (compact and efficient)
   ollama pull phi:latest
   ```

5. **Run the complete application**:
   ```bash
   python run.py
   # Opens automatically in browser at http://localhost:8000
   ```

### Development Mode (Optional)

For development, you can still run services separately:

```bash
# Backend only
cd backend && python -m app.main

# Frontend only  
cd frontend && npm start
```

## 📡 API Endpoints

### Core Endpoints
- `GET /get_puzzle` - Get random puzzle by difficulty
- `POST /submit_move` - Submit and evaluate move
- `POST /get_hint` - Get AI-generated hint
- `POST /start_game` - Start new Puzzle Rush session
- `POST /end_game` - End game and get results
- `GET /stats/{user_id}` - Get user statistics

### Example Usage
```bash
# Get a medium difficulty puzzle
curl http://localhost:8000/get_puzzle?difficulty=medium

# Submit a move
curl -X POST http://localhost:8000/submit_move \
  -H "Content-Type: application/json" \
  -d '{"puzzle_id": "puzzle_001", "move": "Nf3", "time_taken": 5.2, "user_id": "user123"}'

# Get hint for position
curl -X POST http://localhost:8000/get_hint \
  -H "Content-Type: application/json" \
  -d '{"fen": "rnbqkb1r/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3", "difficulty": "easy"}'
```

## 🧪 Development

### Running Tests
```bash
# Backend tests
cd backend
python -m pytest tests/

# Frontend tests
cd frontend
npm test
```

### Project Structure
```
ai-chess-trainer/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI application
│   │   ├── models.py        # Pydantic models
│   │   ├── puzzle_manager.py # Chess logic and puzzles
│   │   ├── llm_client.py    # AI hint generation
│   │   └── __init__.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── services/        # API calls
│   │   ├── hooks/          # Custom hooks
│   │   └── styles/         # Tailwind styles
│   ├── package.json
│   └── tailwind.config.js
└── README.md
```

## 🤖 AI Integration

The system uses local LLMs via Ollama to provide human-like chess hints. The prompt template is designed to:
- Provide tactical guidance without giving away moves
- Adjust complexity based on difficulty level
- Use encouraging, coach-like language
- Focus on key concepts rather than specific variations

### Supported Models
- Phi 3.5 (recommended - compact and efficient)
- Mistral
- Llama 2/3
- Any OpenAI-compatible API

## 🎯 Game Modes

### Puzzle Rush
- **Time Limit**: 3-5 minutes (configurable)
- **Scoring**: +10 for correct, -2 for incorrect
- **Streaks**: Multiplier for consecutive correct answers
- **Difficulty**: Adapts based on performance

### Future Modes
- Puzzle Battle (vs AI)
- Endgame training
- Opening tactics
- Custom puzzle sets

## 🛠️ Configuration

### Environment Variables
```bash
# LLM Configuration
LLM_MODEL=phi:latest
LLM_API_BASE=http://localhost:11434/v1
LLM_API_KEY=ollama

# Stockfish
STOCKFISH_PATH=/path/to/stockfish

# API Settings
API_HOST=0.0.0.0
API_PORT=8000
DEBUG=True
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push to branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📄 License

MIT License - see LICENSE file for details.

## 🙋‍♂️ Support

- Create an issue for bugs or feature requests
- Check existing issues before creating new ones
- Provide detailed reproduction steps for bugs
