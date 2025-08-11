# Design Document

## Overview

The "Play vs Stockfish" feature adds a new game mode to the AI Chess Trainer that allows users to play full chess games against the Stockfish engine. This mode provides real-time position evaluation, move quality feedback, and optional move assistance - all powered purely by Stockfish analysis without LLM involvement. The feature integrates seamlessly with the existing React Native desktop application and FastAPI backend architecture.

## Architecture

### High-Level Architecture

```
┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐
│   React Native      │    │   FastAPI Backend   │    │   Stockfish Engine  │
│   Frontend          │◄──►│   API Server        │◄──►│   Analysis          │
│                     │    │                     │    │                     │
│ - PlayVsStockfish   │    │ - Game Management   │    │ - Position Eval     │
│ - EvaluationBar     │    │ - Move Analysis     │    │ - Move Generation   │
│ - MoveQualityPanel  │    │ - Settings API      │    │ - Good Move Filter  │
│ - GameControls      │    │                     │    │                     │
└─────────────────────┘    └─────────────────────┘    └─────────────────────┘
```

### Component Integration

The new feature integrates with existing components:
- **App.tsx**: Add new menu option and game screen
- **GameContext**: Extend with Stockfish game state management
- **SettingsContext**: Add Stockfish-specific settings
- **Backend API**: New endpoints for game management and analysis

## Components and Interfaces

### Frontend Components

#### 1. PlayVsStockfishScreen Component
```typescript
interface PlayVsStockfishScreenProps {
  onBack: () => void;
}

interface GameState {
  board: Chess;
  gameHistory: string[];
  currentEvaluation: number;
  lastMoveQuality: MoveQuality;
  playerColor: 'white' | 'black';
  gameStatus: 'active' | 'checkmate' | 'stalemate' | 'draw';
  showGoodMoves: boolean;
  goodMoves: string[];
}
```

#### 2. EvaluationBar Component
```typescript
interface EvaluationBarProps {
  evaluation: number; // Stockfish evaluation in centipawns
  playerColor: 'white' | 'black';
}
```

#### 3. MoveQualityPanel Component
```typescript
interface MoveQualityPanelProps {
  moveQuality: MoveQuality;
  lastMove: string;
  bestMove: string;
  evaluationChange: number;
}

type MoveQuality = 'best' | 'excellent' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';
```

#### 4. GameControls Component
```typescript
interface GameControlsProps {
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onNewGame: () => void;
  onResign: () => void;
}
```

#### 5. GoodMovesOverlay Component
```typescript
interface GoodMovesOverlayProps {
  goodMoves: string[];
  onMoveSelect: (move: string) => void;
  visible: boolean;
}
```

### Backend API Endpoints

#### 1. Game Management
```python
@app.post("/stockfish_game/start")
async def start_stockfish_game(request: StockfishGameRequest):
    """Start a new game against Stockfish"""

@app.post("/stockfish_game/move")
async def make_stockfish_move(request: StockfishMoveRequest):
    """Make a move and get Stockfish response"""

@app.get("/stockfish_game/evaluation")
async def get_position_evaluation(fen: str):
    """Get current position evaluation"""

@app.post("/stockfish_game/analyze_move")
async def analyze_move_quality(request: MoveAnalysisRequest):
    """Analyze move quality and get feedback"""
```

#### 2. Move Analysis
```python
@app.post("/stockfish_game/good_moves")
async def get_good_moves(request: GoodMovesRequest):
    """Get filtered list of good moves for position"""

@app.post("/stockfish_game/best_move")
async def get_best_move(fen: str, depth: int):
    """Get Stockfish's best move for position"""
```

## Data Models

### Frontend Models
```typescript
interface StockfishGame {
  id: string;
  playerColor: 'white' | 'black';
  currentFen: string;
  moveHistory: GameMove[];
  gameStatus: GameStatus;
  startTime: Date;
  settings: StockfishGameSettings;
}

interface GameMove {
  move: string;
  fen: string;
  evaluation: number;
  moveQuality: MoveQuality;
  timeSpent: number;
  timestamp: Date;
}

interface StockfishGameSettings {
  engineDepth: number;
  showGoodMoves: boolean;
  timeControl: 'unlimited' | 'per_move';
  timePerMove?: number;
}
```

### Backend Models
```python
class StockfishGameRequest(BaseModel):
    player_color: str  # 'white' or 'black'
    engine_depth: int = 15
    time_control: str = 'unlimited'

class StockfishMoveRequest(BaseModel):
    game_id: str
    move: str
    current_fen: str

class MoveAnalysisRequest(BaseModel):
    fen: str
    move: str
    depth: int = 15

class GoodMovesRequest(BaseModel):
    fen: str
    depth: int = 15
    evaluation_threshold: float = 0.5  # Max eval loss for "good" moves

class StockfishGameResponse(BaseModel):
    game_id: str
    current_fen: str
    evaluation: float
    move_quality: str
    best_move: str
    stockfish_move: Optional[str]
    game_status: str
```

## Error Handling

### Frontend Error Handling
```typescript
class StockfishGameError extends Error {
  constructor(message: string, public code: string) {
    super(message);
  }
}

// Error scenarios:
// - Stockfish engine not available
// - Invalid move attempted
// - Game state corruption
// - Network connectivity issues
```

### Backend Error Handling
```python
class StockfishEngineError(Exception):
    """Raised when Stockfish engine fails"""
    pass

class InvalidMoveError(Exception):
    """Raised when an invalid move is attempted"""
    pass

class GameNotFoundError(Exception):
    """Raised when game ID is not found"""
    pass

# Error responses include:
# - 400: Invalid move or request
# - 404: Game not found
# - 500: Stockfish engine error
# - 503: Engine temporarily unavailable
```

## Testing Strategy

### Unit Tests

#### Frontend Tests
```typescript
// PlayVsStockfishScreen.test.tsx
describe('PlayVsStockfishScreen', () => {
  test('initializes new game correctly');
  test('handles player moves');
  test('displays evaluation bar updates');
  test('shows move quality feedback');
  test('handles undo/redo operations');
});

// EvaluationBar.test.tsx
describe('EvaluationBar', () => {
  test('displays evaluation correctly for white');
  test('displays evaluation correctly for black');
  test('handles extreme evaluations');
});
```

#### Backend Tests
```python
# test_stockfish_game.py
class TestStockfishGame:
    def test_start_game(self):
        """Test game initialization"""
        
    def test_make_move(self):
        """Test move validation and processing"""
        
    def test_move_analysis(self):
        """Test move quality analysis"""
        
    def test_good_moves_filter(self):
        """Test filtering of good moves"""
        
    def test_evaluation_accuracy(self):
        """Test position evaluation"""
```

### Integration Tests

#### API Integration
```python
# test_stockfish_api.py
class TestStockfishAPI:
    def test_full_game_flow(self):
        """Test complete game from start to finish"""
        
    def test_move_quality_classification(self):
        """Test move quality categories"""
        
    def test_good_moves_filtering(self):
        """Test good moves vs all legal moves"""
```

#### Frontend Integration
```typescript
// StockfishGame.integration.test.tsx
describe('Stockfish Game Integration', () => {
  test('complete game flow');
  test('evaluation bar updates with moves');
  test('move quality feedback accuracy');
  test('undo/redo functionality');
});
```

### Performance Tests

#### Engine Performance
```python
# test_stockfish_performance.py
class TestStockfishPerformance:
    def test_analysis_speed(self):
        """Ensure analysis completes within time limits"""
        
    def test_concurrent_games(self):
        """Test multiple simultaneous games"""
        
    def test_memory_usage(self):
        """Monitor memory usage during long games"""
```

#### Frontend Performance
```typescript
// Performance.test.tsx
describe('Performance Tests', () => {
  test('board rendering performance');
  test('evaluation bar update speed');
  test('move animation smoothness');
});
```

### User Acceptance Tests

#### Game Flow Tests
1. **New Game Creation**: User can start game, choose color, set difficulty
2. **Move Making**: User can make legal moves, see immediate feedback
3. **Evaluation Display**: Real-time evaluation bar updates correctly
4. **Move Quality**: Accurate move quality classification and display
5. **Good Moves**: Optional good moves display works correctly
6. **Undo/Redo**: Move history navigation functions properly
7. **Game Endings**: Checkmate, stalemate, and draw detection
8. **Settings**: Engine depth and display options work correctly

#### Edge Case Tests
1. **Engine Failure**: Graceful handling when Stockfish unavailable
2. **Invalid Moves**: Proper rejection and user feedback
3. **Time Pressure**: Performance under time constraints
4. **Complex Positions**: Accurate analysis in tactical positions
5. **Endgames**: Correct evaluation in endgame scenarios

## Implementation Notes

### Move Quality Classification
```python
def classify_move_quality(evaluation_before: float, evaluation_after: float, best_eval: float) -> str:
    """
    Classify move quality based on evaluation changes
    
    Thresholds (in centipawns):
    - Best: Move matches engine's top choice
    - Excellent: Within 25cp of best
    - Good: Within 50cp of best  
    - Inaccuracy: 50-100cp worse than best
    - Mistake: 100-300cp worse than best
    - Blunder: 300+cp worse than best
    """
```

### Good Moves Filtering
```python
def filter_good_moves(fen: str, depth: int, threshold: float = 0.5) -> List[str]:
    """
    Filter legal moves to show only reasonable options
    
    Criteria for "good" moves:
    - Don't lose more than threshold in evaluation
    - Don't hang pieces without compensation
    - Don't allow immediate tactical shots
    """
```

### Evaluation Bar Scaling
```typescript
const evaluationToPercentage = (eval: number): number => {
  // Convert centipawn evaluation to 0-100 percentage
  // Use sigmoid-like function for better visual representation
  const clampedEval = Math.max(-1000, Math.min(1000, eval));
  return 50 + (clampedEval / 20); // Roughly -1000cp = 0%, +1000cp = 100%
};
```

### Performance Optimizations
1. **Analysis Caching**: Cache Stockfish analysis results for positions
2. **Lazy Loading**: Load good moves only when feature is enabled
3. **Debounced Updates**: Prevent excessive API calls during rapid moves
4. **Background Analysis**: Pre-analyze likely next positions
5. **Memory Management**: Clean up old game states and analysis data