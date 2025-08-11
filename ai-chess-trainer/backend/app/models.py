from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from datetime import datetime

class Puzzle(BaseModel):
    id: str
    fen: str
    solution: List[str]
    difficulty: str
    themes: List[str] = []
    description: Optional[str] = None
    rating: Optional[int] = None

class MoveSubmission(BaseModel):
    puzzle_id: str
    move: str
    time_taken: float
    user_id: str
    current_fen: Optional[str] = None

class HintRequest(BaseModel):
    fen: str
    difficulty: str = "medium"
    context: Optional[Dict[str, Any]] = None

class GameStats(BaseModel):
    user_id: str
    total_puzzles: int
    correct_puzzles: int
    current_streak: int
    best_streak: int
    total_score: int
    average_time: float
    games_played: int

class GameSession(BaseModel):
    game_id: str
    user_id: str
    start_time: datetime
    end_time: Optional[datetime] = None
    time_limit: int
    puzzles_solved: int = 0
    score: int = 0
    current_streak: int = 0
    is_active: bool = True

class MoveResult(BaseModel):
    is_correct: bool
    is_complete: bool
    next_move: Optional[str] = None
    score_change: int
    message: Optional[str] = None
    new_puzzle: Optional[Puzzle] = None


class StockfishGameRequest(BaseModel):
    player_color: str  # 'white' or 'black'
    engine_depth: int = 10
    time_control: Optional[str] = None

class StockfishMoveRequest(BaseModel):
    game_id: str
    move: str  # In UCI format, e.g., 'e2e4'

class MoveAnalysisRequest(BaseModel):
    fen: str
    move: str

class GoodMovesRequest(BaseModel):
    fen: str
    
class PositionAnalysisRequest(BaseModel):
    fen: str
    depth: Optional[int] = 15

class MoveExplanationRequest(BaseModel):
    fen: str
    move_uci: str
    analysis_context: Optional[Dict[str, Any]] = None

class SuggestAlternativesRequest(BaseModel):
    fen: str
    move_uci: str
    analysis_context: Optional[Dict[str, Any]] = None

class AskAIRequest(BaseModel):
    fen: str
    question: str
    analysis_context: Optional[Dict[str, Any]] = None

class OverridePositionRequest(BaseModel):
    game_id: str
    fen: str  # New FEN to set as authoritative engine position

class StockfishGameResponse(BaseModel):
    game_id: str
    fen: str
    player_color: str
    status: str # e.g., 'active', 'checkmate', 'stalemate'
    history: List[str] = [] # List of moves in UCI format (e.g., ['e2e4', 'd7d5'])
    engine_depth: int
    time_control: Optional[str] = None
