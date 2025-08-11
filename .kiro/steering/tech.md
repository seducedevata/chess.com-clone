# Technology Stack

## Backend (Python/FastAPI)
- **Framework**: FastAPI with async support
- **Chess Engine**: python-chess library + Stockfish binary
- **AI Integration**: Local LLM via Ollama/OpenAI-compatible API
- **Key Dependencies**:
  - `fastapi==0.104.1` - Web framework
  - `python-chess==1.999` - Chess logic and FEN handling
  - `stockfish==3.28.0` - Engine integration
  - `ollama==0.1.7` - Local LLM client
  - `openai==1.3.7` - OpenAI-compatible API client
  - `pydantic==2.5.0` - Data validation and models

## Frontend (React Native)
- **Framework**: React Native 0.79.3 for Windows/macOS
- **Chess Logic**: chess.js for move validation and game state
- **Styling**: React Native StyleSheet with native components
- **HTTP Client**: Axios for API communication
- **Key Dependencies**:
  - `react-native-windows==0.79.3` - Native Windows support
  - `chess.js==1.4.0` - Chess game logic
  - `axios==1.11.0` - HTTP client
  - `react-native-svg==15.12.0` - Vector graphics support

## External Dependencies
- **Stockfish**: Chess engine binary (must be installed separately)
- **Ollama**: Local LLM server for AI hints
- **Supported LLM Models**: Phi (recommended - compact and efficient), Mistral, Llama 2/3

## Common Commands

### Backend Development
```bash
cd backend
pip install -r requirements.txt
python -m app.main  # Start FastAPI server on :8000
python -m pytest tests/  # Run tests
```

### React Native Development
```bash
cd AIChessTrainerDesktop
npm install
npm run dev  # Start backend + React Native metro
npm run windows  # Build and run Windows app
npm test  # Run tests
```

### Native Desktop App Setup
```bash
# Install dependencies
cd backend && pip install -r requirements.txt
cd ../AIChessTrainerDesktop && npm install

# Run the complete application
cd AIChessTrainerDesktop && npm run app  # Starts backend + React Native app
```

### Environment Setup
```bash
# Install Ollama
curl -fsSL https://ollama.ai/install.sh | sh
ollama pull phi:latest

# Copy environment template
cp backend/.env.example backend/.env

# Install React Native Windows dependencies (run as administrator)
powershell -ExecutionPolicy Bypass -File "node_modules\react-native-windows\scripts\rnw-dependencies.ps1"
```

## Development Standards
- Backend uses async/await patterns for all endpoints
- React Native uses functional components with hooks (no class components)
- API follows RESTful conventions
- All chess positions use FEN notation
- Error handling with proper HTTP status codes
- Native desktop app with React Native Windows
- StyleSheet-based styling (no CSS frameworks)
- Platform-specific UI components for native feel