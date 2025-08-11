import chess
import chess.engine
import json
import random
from typing import List, Dict, Optional, Any
from datetime import datetime
import os
import logging
import platform
import asyncio
import subprocess

# Set Windows-compatible event loop policy before any async operations
if platform.system() == "Windows":
    try:
        # Try setting the selector event loop policy for Windows
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    except AttributeError:
        # Fallback if WindowsSelectorEventLoopPolicy doesn't exist
        pass

def _create_engine_windows_safe(stockfish_path: str):
    """Windows-safe engine creation that avoids asyncio subprocess issues"""
    # First try the standard chess.engine approach
    try:
        return chess.engine.SimpleEngine.popen_uci(stockfish_path)
    except (NotImplementedError, Exception) as e:
        logger.info(f"Standard chess.engine failed ({e}), trying stockfish library fallback...")
        # If chess.engine fails on Windows, use the stockfish library as fallback
        try:
            from stockfish import Stockfish
            
            # Create a wrapper class that mimics chess.engine interface
            class StockfishWrapper:
                def __init__(self, stockfish_path):
                    self.stockfish = Stockfish(stockfish_path)
                    self.stockfish.set_depth(15)
                    
                def configure(self, options):
                    """Configure the engine with options"""
                    if "Hash" in options:
                        # Stockfish library doesn't expose hash setting directly
                        pass
                    if "Threads" in options:
                        # Stockfish library doesn't expose threads setting directly  
                        pass
                    if "Skill Level" in options:
                        self.stockfish.set_skill_level(options["Skill Level"])
                
                def ping(self):
                    """Check if the engine is responsive"""
                    try:
                        # Test engine responsiveness by checking if it's valid
                        return self.stockfish.is_fen_valid("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")
                    except Exception:
                        raise RuntimeError("Stockfish engine is not responsive")
                
                def quit(self):
                    """Quit the engine"""
                    # Stockfish library handles cleanup internally
                    pass
                    
                def play(self, board, limit):
                    """Get the best move for the current position"""
                    self.stockfish.set_position(board.move_stack)
                    best_move = self.stockfish.get_best_move()
                    if best_move:
                        from chess import Move
                        move = Move.from_uci(best_move)
                        # Create a simple result object
                        class PlayResult:
                            def __init__(self, move):
                                self.move = move
                        return PlayResult(move)
                    return None
                
                def analyse(self, board, limit):
                    """Analyze the current position"""
                    self.stockfish.set_position(board.move_stack)
                    evaluation = self.stockfish.get_evaluation()
                    best_move = self.stockfish.get_best_move()
                    
                    # Create a simple analysis result
                    class AnalysisResult:
                        def __init__(self, evaluation, best_move):
                            self.evaluation = evaluation
                            self.best_move = best_move
                            
                    return AnalysisResult(evaluation, best_move)
            
            wrapper = StockfishWrapper(stockfish_path)
            logger.info("Successfully created Stockfish wrapper engine")
            return wrapper
            
        except Exception as wrapper_error:
            logger.error(f"Stockfish wrapper also failed: {wrapper_error}")
            return None

from .models import Puzzle, MoveResult, GameSession
from .settings import settings_manager

logger = logging.getLogger(__name__)

class StockfishGameManager:
    def __init__(self, stockfish_path: str):
        self.games = {}
        self.stockfish_path = stockfish_path
        self.engine = self._init_engine()

    def _init_engine(self):
        if self.stockfish_path and os.path.exists(self.stockfish_path):
            try:
                logger.info(f"Initializing StockfishGameManager engine at: {self.stockfish_path}")
                engine = _create_engine_windows_safe(self.stockfish_path)
                if engine:
                    logger.info("StockfishGameManager engine created, configuring...")
                    engine.configure({"Hash": 128, "Threads": 2, "Skill Level": 20})
                    logger.info(f"StockfishGameManager engine initialized successfully at {self.stockfish_path}")
                    return engine
                else:
                    logger.error("Failed to create StockfishGameManager engine")
                    return None
            except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
                logger.error(f"Chess engine error initializing StockfishGameManager: {str(ee)} | {repr(ee)}. Stockfish game features will be unavailable.")
                return None
            except Exception as e:
                logger.error(f"General error initializing StockfishGameManager engine: {str(e)} | {repr(e)} | {type(e).__name__}. Stockfish game features will be unavailable.")
                import traceback
                logger.error(f"Full traceback: {traceback.format_exc()}")
                return None
        else:
            logger.warning(f"Stockfish path not found or invalid for StockfishGameManager: {self.stockfish_path}. Stockfish game features will be unavailable.")
            return None

    def _check_engine_health(self):
        if not self.engine:
            logger.warning("StockfishGameManager engine is not initialized. Attempting to re-initialize.")
            self.engine = self._init_engine()
            if not self.engine:
                raise RuntimeError("StockfishGameManager engine could not be re-initialized.")
            return

        try:
            # Send a simple 'isready' command to check responsiveness
            self.engine.ping()
            logger.debug("StockfishGameManager engine is healthy.")
        except Exception as e:
            logger.error(f"StockfishGameManager engine is unresponsive: {e}. Attempting to re-initialize.")
            self.close_engine() # Close the old, unresponsive engine
            self.engine = self._init_engine()
            if not self.engine:
                raise RuntimeError("StockfishGameManager engine could not be re-initialized after unresponsiveness.")

    async def start_game(self, player_color: str, engine_depth: int, time_control: Optional[str]) -> Dict[str, Any]:
        self._check_engine_health() # Ensure engine is healthy before starting
        if not self.engine:
            raise RuntimeError("Stockfish engine not initialized or available. Cannot start game.")
        game_id = f"sf_game_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{random.randint(1000, 9999)}"
        initial_board = chess.Board()
        self.games[game_id] = {
            "board": initial_board,
            "player_color": player_color,
            "engine_depth": engine_depth,
            "time_control": time_control,
            "move_history": [],
            "status": "active"
        }
        logger.info(f"Started new Stockfish game: {game_id}")

        # If player is black, Stockfish (white) makes the first move
        if player_color == "black":
            try:
                result = self.engine.play(initial_board, chess.engine.Limit(depth=engine_depth, time=1.0))
                engine_move = result.move
                initial_board.push(engine_move)
                self.games[game_id]["move_history"].append(engine_move.uci())
                logger.info(f"Stockfish (white) made first move: {engine_move.uci()}")
            except Exception as e:
                logger.error(f"Error during Stockfish first move: {e}", exc_info=True)
                raise RuntimeError(f"Stockfish engine error during first move: {e}")

        return {
            "game_id": game_id,
            "fen": initial_board.fen(),
            "player_color": player_color,
            "status": self.games[game_id]["status"],
            "history": self.games[game_id]["move_history"],
            "engine_depth": engine_depth,
            "time_control": time_control
        }

    def make_move(self, game_id: str, move_uci: str) -> Dict[str, Any]:
        if game_id not in self.games:
            raise ValueError("Game not found")

        game = self.games[game_id]
        board = game["board"]

        try:
            move = chess.Move.from_uci(move_uci)
            if move not in board.legal_moves:
                raise ValueError("Illegal move")

            board.push(move)
            game["move_history"].append(move_uci)

            # Check for game over after player's move
            if board.is_checkmate():
                game["status"] = "checkmate"
                return {"status": "checkmate", "fen": board.fen(), "engine_move": None, "reason": "checkmate"}
            elif board.is_stalemate():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": None, "reason": "stalemate"}
            elif board.is_insufficient_material():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": None, "reason": "insufficient_material"}
            elif board.is_seventyfive_moves():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": None, "reason": "seventyfive_moves"}
            elif board.is_fivefold_repetition():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": None, "reason": "fivefold_repetition"}

            # Store FEN before engine makes its move
            fen_before_engine_move = board.fen()

            # If game is not over, get Stockfish's move
            self._check_engine_health()
            if not self.engine:
                logger.warning("Stockfish engine not available, cannot make engine move.")
                return {"status": game["status"], "fen": board.fen(), "engine_move": None, "reason": "engine_unavailable"}

            try:
                result = self.engine.play(board, chess.engine.Limit(depth=game["engine_depth"], time=1.0))
            except chess.engine.EngineTerminatedError:
                logger.error("Stockfish engine terminated during play. Attempting to re-initialize.")
                self.close_engine()
                self.engine = self._init_engine()
                raise RuntimeError("Stockfish engine terminated. Please try again.")
            except chess.engine.EngineError as e:
                logger.error(f"Stockfish engine error during play: {e}. Attempting to re-initialize.")
                self.close_engine()
                self.engine = self._init_engine()
                raise RuntimeError(f"Stockfish engine error: {e}. Please try again.")
            engine_move = result.move
            board.push(engine_move)
            game["move_history"].append(engine_move.uci())

            # Check for game over after engine's move
            if board.is_checkmate():
                game["status"] = "checkmate"
                return {"status": "checkmate", "fen": board.fen(), "engine_move": engine_move.uci(), "reason": "checkmate"}
            elif board.is_stalemate():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": engine_move.uci(), "reason": "stalemate"}
            elif board.is_insufficient_material():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": engine_move.uci(), "reason": "insufficient_material"}
            elif board.is_seventyfive_moves():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": engine_move.uci(), "reason": "seventyfive_moves"}
            elif board.is_fivefold_repetition():
                game["status"] = "draw"
                return {"status": "draw", "fen": board.fen(), "engine_move": engine_move.uci(), "reason": "fivefold_repetition"}

            return {
                "status": game["status"],
                "fen": board.fen(),
                "engine_move": engine_move.uci(),
                "reason": "",
                "fen_before_engine_move": fen_before_engine_move # Add this line
            }

        except Exception as e:
            logger.error(f"Error making move in game {game_id}: {e}")
            raise

    def override_position(self, game_id: str, fen: str) -> Dict[str, Any]:
        """Force set a game's board to a provided FEN (used after user undoes locally)."""
        if game_id not in self.games:
            raise ValueError("Game not found")
        try:
            board = chess.Board(fen)
        except ValueError as e:
            raise ValueError(f"Invalid FEN provided: {e}")
        game = self.games[game_id]
        game["board"] = board
        # We cannot reconstruct move_history reliably from arbitrary FEN; leave as-is
        logger.info(f"Overrode position for game {game_id} -> {fen}")
        return {
            "status": game["status"],
            "fen": board.fen(),
            "engine_move": None,
            "history": game["move_history"],
            "player_color": game["player_color"],
            "engine_depth": game["engine_depth"],
            "time_control": game["time_control"]
        }

    def get_evaluation(self, fen: str, depth: int) -> Dict[str, Any]:
        if not self.engine:
            raise RuntimeError("Stockfish engine not initialized")

        board = chess.Board(fen)
        info = self.engine.analyse(board, chess.engine.Limit(depth=depth, time=1.0))
        score = info.get("score").relative.score(mate_score=10000)
        return {"evaluation": score / 100.0, "depth": depth}

    def close_engine(self):
        if self.engine:
            self.engine.quit()
            self.engine = None
            logger.info("StockfishGameManager engine closed.")

    def check_engine_health(self) -> str:
        """Checks the health of the Stockfish engine and attempts to restart if necessary."""
        try:
            self._check_engine_health()
            return "responsive"
        except RuntimeError as e:
            logger.error(f"Stockfish engine health check failed: {e}")
            return f"unresponsive: {e}"
        except Exception as e:
            logger.error(f"Unexpected error during Stockfish health check: {e}")
            return f"error: {e}"

class ChessAnalyzer:
    def __init__(self, stockfish_path: str):
        self.stockfish_path = stockfish_path
        self.engine = None
        self._init_engine()

    def _init_engine(self):
        if self.stockfish_path and os.path.exists(self.stockfish_path):
            try:
                self.engine = _create_engine_windows_safe(self.stockfish_path)
                if self.engine:
                    self.engine.configure({"Hash": 128, "Threads": 2, "Skill Level": 20})
                    logger.info(f"ChessAnalyzer engine initialized at {self.stockfish_path}")
                else:
                    logger.error("Could not initialize ChessAnalyzer engine: Failed to create engine. AI analysis features will be unavailable.")
            except Exception as e:
                logger.error(f"Could not initialize ChessAnalyzer engine: {e}. AI analysis features will be unavailable.")
                self.engine = None
        else:
            logger.warning("Stockfish path not found or invalid for ChessAnalyzer. AI analysis features will be unavailable.")
            self.engine = None

    def _check_engine_health(self):
        if not self.engine:
            logger.warning("ChessAnalyzer engine is not initialized. Attempting to re-initialize.")
            self._init_engine()
            if not self.engine:
                raise RuntimeError("ChessAnalyzer engine could not be re-initialized.")
            return

        try:
            self.engine.ping()
            logger.debug("ChessAnalyzer engine is healthy.")
        except Exception as e:
            logger.error(f"ChessAnalyzer engine is unresponsive: {e}. Attempting to re-initialize.")
            self.close_engine()
            self._init_engine()
            if not self.engine:
                raise RuntimeError("ChessAnalyzer engine could not be re-initialized after unresponsiveness.")

    def close_engine(self):
        if self.engine:
            self.engine.quit()
            self.engine = None
            logger.info("ChessAnalyzer engine closed.")

    

    _piece_values = {
        chess.PAWN: 1,
        chess.KNIGHT: 3,
        chess.BISHOP: 3,
        chess.ROOK: 5,
        chess.QUEEN: 9,
        chess.KING: 0
    }

    def analyze_position(self, fen: str, depth: int = 10) -> Dict[str, Any]:
        """Performs a comprehensive analysis of the given FEN position."""
        try:
            self._check_engine_health()
        except RuntimeError as e:
            logger.error(f"ChessAnalyzer engine health check failed: {e}")
            return {"error": f"Stockfish engine unhealthy: {e}"}

        board = chess.Board(fen)
        try:
            info = self.engine.analyse(board, chess.engine.Limit(depth=depth), multipv=3)
        except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
            logger.error(f"Stockfish engine error during position analysis: {ee}")
            self.engine = None # Mark engine as bad
            raise RuntimeError(f"Stockfish engine error during position analysis: {ee}")
        except Exception as e:
            logger.error(f"Error during position analysis: {e}")
            raise

        analysis_result = {
            "fen": fen,
            "depth": depth,
            "best_move": board.san(info[0]["pv"][0]) if info and info[0]["pv"] else None,
            "evaluation": self._format_evaluation(info[0]["score"]) if info else "N/A",
            "tactical_motifs": self._detect_tactical_motifs(board),
            "strategic_themes": self._analyze_strategic_themes(board),
            "threats": self._detect_threats(board),
            "weaknesses": self._analyze_weaknesses(board),
            "top_variations": [
                {"move": board.san(i["pv"][0]), "eval": self._format_evaluation(i["score"])}
                for i in info if i["pv"]
            ]
        }
        return analysis_result

    def _detect_forks(self, board: chess.Board) -> List[str]:
        """Detects simple forks."""
        forks = []
        # Iterate through all pieces of the current player
        for square in board.pieces(board.turn, chess.KNIGHT) | \
                       board.pieces(board.turn, chess.BISHOP) | \
                       board.pieces(board.turn, chess.ROOK) | \
                       board.pieces(board.turn, chess.QUEEN):
            
            # Get all squares attacked by this piece
            attacked_squares = board.attacks(square)
            
            valuable_targets = []
            for attacked_sq in attacked_squares:
                target_piece = board.piece_at(attacked_sq)
                if target_piece and target_piece.color != board.turn:
                    # Consider Queen, Rook, Bishop, Knight as valuable targets for a fork
                    if target_piece.piece_type in [chess.QUEEN, chess.ROOK, chess.BISHOP, chess.KNIGHT]:
                        valuable_targets.append(target_piece)
            
            # If the piece attacks two or more valuable targets, it's a fork
            if len(valuable_targets) >= 2:
                forks.append(f"Fork by {board.piece_at(square).symbol()} on {chess.square_name(square)} attacking {', '.join([p.symbol() for p in valuable_targets])}")
        return list(set(forks))

    def _format_evaluation(self, score) -> str:
        """Formats Stockfish score for human reading."""
        if score.is_mate():
            return f"Mate in {score.mate()}" if score.mate() > 0 else f"Mated in {abs(score.mate())}"
        return f"{score.cp / 100.0:.2f}"

    def _detect_tactical_motifs(self, board: chess.Board) -> List[str]:
        """Detects common tactical motifs (simplified)."""
        motifs = []
        motifs.extend(self._detect_forks(board))
        motifs.extend(self._detect_pins(board))
        motifs.extend(self._detect_skewers(board))
        motifs.extend(self._detect_discovered_attacks(board))
        motifs.extend(self._detect_sacrifices(board))
        return list(set(motifs))

    def _detect_pins(self, board: chess.Board) -> List[str]:
        """Detects pins (absolute and relative)."""
        pins = []
        # Iterate through all pieces of the current player
        for square in board.pieces(board.turn, chess.KNIGHT) | \
                       board.pieces(board.turn, chess.BISHOP) | \
                       board.pieces(board.turn, chess.ROOK) | \
                       board.pieces(board.turn, chess.QUEEN) | \
                       board.pieces(board.turn, chess.PAWN):
            
            # Check for absolute pins
            if board.is_pinned(board.turn, square):
                # Find the piece that is pinning it
                for attacker_square in board.attackers(not board.turn, square):
                    attacker_piece = board.piece_at(attacker_square)
                    if attacker_piece and attacker_piece.piece_type in [chess.ROOK, chess.BISHOP, chess.QUEEN]:
                        # Check if the attacker, pinned piece, and king are collinear
                        king_square = board.king(board.turn)
                        if king_square and board.is_collinear(attacker_square, square, king_square):
                            pins.append(f"Absolute pin on {board.piece_at(square).symbol()} on {chess.square_name(square)} by {attacker_piece.symbol()} on {chess.square_name(attacker_square)}")
                            break
        return list(set(pins))

    def _detect_skewers(self, board: chess.Board) -> List[str]:
        """Detects skewers."""
        skewers = []
        # Iterate through all squares to find potential attacking pieces (opponent's sliding pieces)
        for attacker_sq in chess.SQUARES:
            attacker_piece = board.piece_at(attacker_sq)
            if attacker_piece and attacker_piece.color != board.turn and \
               attacker_piece.piece_type in [chess.ROOK, chess.BISHOP, chess.QUEEN]:

                # Get all possible directions from the attacker
                directions = []
                if attacker_piece.piece_type in [chess.ROOK, chess.QUEEN]:
                    directions.extend([(0, 1), (0, -1), (1, 0), (-1, 0)])  # Horizontal and vertical
                if attacker_piece.piece_type in [chess.BISHOP, chess.QUEEN]:
                    directions.extend([(1, 1), (1, -1), (-1, 1), (-1, -1)])  # Diagonal
                
                for file_delta, rank_delta in directions:
                    ray_squares = []
                    for i in range(1, 8): # Max 7 squares away
                        new_file = chess.square_file(attacker_sq) + file_delta * i
                        new_rank = chess.square_rank(attacker_sq) + rank_delta * i
                        if not (0 <= new_file <= 7 and 0 <= new_rank <= 7):
                            break # Out of board
                        target_sq = chess.square(new_file, new_rank)
                        ray_squares.append(target_sq)

                    pieces_on_ray = []
                    for sq in ray_squares:
                        piece = board.piece_at(sq)
                        if piece:
                            pieces_on_ray.append((sq, piece))
                            if len(pieces_on_ray) == 2: # Found two pieces, break
                                break
                    
                    if len(pieces_on_ray) == 2:
                        first_target_sq, first_target_piece = pieces_on_ray[0]
                        second_target_sq, second_target_piece = pieces_on_ray[1]

                        # Both targets must belong to the current player
                        if first_target_piece.color == board.turn and second_target_piece.color == board.turn:
                            # The first target must be more valuable than the second
                            if self._piece_values.get(first_target_piece.piece_type, 0) > \
                               self._piece_values.get(second_target_piece.piece_type, 0):
                                skewers.append(f"Skewer by {attacker_piece.symbol()} on {chess.square_name(attacker_sq)} targeting {first_target_piece.symbol()} on {chess.square_name(first_target_sq)} and {second_target_piece.symbol()} on {chess.square_name(second_target_sq)}")
        return list(set(skewers))

    def _detect_discovered_attacks(self, board: chess.Board) -> List[str]:
        """Detects discovered attacks."""
        discovered_attacks = []
        # Iterate through all pieces of the current player
        for square in board.pieces(board.turn, chess.KNIGHT) | \
                       board.pieces(board.turn, chess.BISHOP) | \
                       board.pieces(board.turn, chess.ROOK) | \
                       board.pieces(board.turn, chess.QUEEN) | \
                       board.pieces(board.turn, chess.PAWN):
            
            piece = board.piece_at(square)
            if piece:
                # Temporarily remove the piece to see if it uncovers an attack
                board.remove_piece_at(square)
                
                # Check if any new attacks are revealed by the removal of the piece
                for attacked_square in chess.SQUARES:
                    if board.is_attacked_by(board.turn, attacked_square):
                        # Ensure the attacked square is occupied by an opponent's piece
                        target_piece = board.piece_at(attacked_square)
                        if target_piece and target_piece.color != board.turn:
                            # Check if this attack was NOT present before removing the piece
                            original_board = board.copy()
                            original_board.set_piece_at(square, piece)
                            if not original_board.is_attacked_by(board.turn, attacked_square):
                                discovered_attacks.append(f"Discovered attack by {piece.symbol()} on {chess.square_name(square)} revealing attack on {target_piece.symbol()} on {chess.square_name(attacked_square)}")
                board.set_piece_at(square, piece) # Restore the piece
        return list(set(discovered_attacks))

    def _detect_sacrifices(self, board: chess.Board) -> List[str]:
        """Detects potential sacrifices."""
        sacrifices = []
        for move in board.legal_moves:
            piece_moved = board.piece_at(move.from_square)
            if piece_moved:
                # Check if the destination square is attacked by an opponent's piece
                if board.is_attacked_by(not board.turn, move.to_square):
                    # Get the value of the piece being moved
                    piece_value = self._piece_values.get(piece_moved.piece_type, 0)

                    # Check if the piece is moving to a square attacked by a lower or equal value piece
                    is_potential_sacrifice = False
                    for attacker_square in board.attackers(not board.turn, move.to_square):
                        attacker_piece = board.piece_at(attacker_square)
                        if attacker_piece:
                            attacker_value = self._piece_values.get(attacker_piece.piece_type, 0)
                            if piece_value >= attacker_value:
                                is_potential_sacrifice = True
                                break
                    
                    if is_potential_sacrifice:
                        # Temporarily make the move to check for immediate tactical gains
                        board.push(move)
                        
                        # Check for check or discovered attack after the move
                        if board.is_check():
                            sacrifices.append(f"Potential sacrifice of {piece_moved.symbol()} on {chess.square_name(move.to_square)} leading to a check")
                        elif self._detect_discovered_attacks(board): # This will call the improved discovered attacks
                            sacrifices.append(f"Potential sacrifice of {piece_moved.symbol()} on {chess.square_name(move.to_square)} leading to a discovered attack")
                        
                        board.pop() # Undo the move
        return list(set(sacrifices))

    def _analyze_strategic_themes(self, board: chess.Board) -> List[str]:
        """Analyzes strategic themes (simplified)."""
        themes = []
        themes.extend(self._analyze_king_safety(board))
        themes.extend(self._analyze_piece_activity(board))
        themes.extend(self._analyze_pawn_structure(board))
        themes.extend(self._analyze_space_advantage(board))
        themes.extend(self._analyze_weaknesses(board))
        return list(set(themes))

    def _analyze_king_safety(self, board: chess.Board) -> List[str]:
        """Analyzes king safety based on pawn shield, open files/diagonals, and king exposure."""
        safety_issues = []
        king_square = board.king(board.turn)
        if not king_square:
            return safety_issues

        # 1. Pawn Shield Analysis
        # Check pawns in front of the king (one or two ranks depending on color)
        pawn_shield_count = 0
        king_file = chess.square_file(king_square)
        king_rank = chess.square_rank(king_square)

        # Define squares in front of the king for pawn shield check
        if board.turn == chess.WHITE:
            shield_ranks = [king_rank + 1, king_rank + 2]
        else:
            shield_ranks = [king_rank - 1, king_rank - 2]

        for file_offset in [-1, 0, 1]:
            for rank_offset in shield_ranks:
                sq = chess.square(king_file + file_offset, rank_offset)
                if chess.square_rank(sq) in range(8) and chess.square_file(sq) in range(8):
                    piece = board.piece_at(sq)
                    if piece and piece.piece_type == chess.PAWN and piece.color == board.turn:
                        pawn_shield_count += 1

        if pawn_shield_count < 2: # Less than 2 pawns in front is a concern
            safety_issues.append("King safety concern: Weak pawn shield")

        # 2. Open Files/Diagonals towards the King
        # Check for open files/ranks/diagonals leading to the king
        for sq in chess.SQUARES:
            piece = board.piece_at(sq)
            if piece and piece.color != board.turn and piece.piece_type in [chess.ROOK, chess.QUEEN, chess.BISHOP]:
                # Check if the piece attacks the king's square directly
                if board.is_attacked_by(piece.color, king_square):
                    # Check if the path is clear (no friendly pieces blocking)
                    path_clear = True
                    for between_sq in chess.SquareSet.between(sq, king_square):
                        if board.piece_at(between_sq) and board.piece_at(between_sq).color == board.turn:
                            path_clear = False
                            break
                    if path_clear:
                        if piece.piece_type in [chess.ROOK, chess.QUEEN] and (chess.file_of(sq) == king_file or chess.rank_of(sq) == king_rank):
                            safety_issues.append(f"King safety concern: Open {('file' if chess.file_of(sq) == king_file else 'rank')} towards king by {piece.symbol()}")
                        elif piece.piece_type in [chess.BISHOP, chess.QUEEN] and abs(chess.file_of(sq) - king_file) == abs(chess.rank_of(sq) - king_rank):
                            safety_issues.append(f"King safety concern: Open diagonal towards king by {piece.symbol()}")

        # 3. King Exposure (number of attacking pieces near king)
        attackers_near_king = 0
        for attacker_sq in chess.SquareSet.around_square(king_square):
            piece = board.piece_at(attacker_sq)
            if piece and piece.color != board.turn:
                attackers_near_king += 1
        
        if attackers_near_king >= 2: # Two or more attackers near king
            safety_issues.append("King safety concern: King exposed to multiple attackers")

        return list(set(safety_issues))

    def _analyze_piece_activity(self, board: chess.Board) -> List[str]:
        """Analyzes piece activity based on number of legal moves and control of central squares."""
        activity_issues = []
        
        # Calculate activity for current player
        active_moves = 0
        central_control = 0
        
        for square in chess.SQUARES:
            piece = board.piece_at(square)
            if piece and piece.color == board.turn:
                # Count legal moves for each piece
                for move in board.legal_moves:
                    if move.from_square == square:
                        active_moves += 1
                
                # Check for central control (e4, d4, e5, d5)
                if square in [chess.E4, chess.D4, chess.E5, chess.D5]:
                    central_control += 1
        
        # Simple heuristics for activity
        if active_moves < 10: # Arbitrary threshold for low activity
            activity_issues.append("Piece activity concern: Low number of active moves")
        
        if central_control < 2: # Arbitrary threshold for low central control
            activity_issues.append("Piece activity concern: Lack of central control")
            
        return list(set(activity_issues))

    def _analyze_pawn_structure(self, board: chess.Board) -> List[str]:
        """Analyzes pawn structure for weaknesses like isolated, doubled, and backward pawns."""
        pawn_structure_issues = []

        for color in [chess.WHITE, chess.BLACK]:
            pawns = board.pieces(chess.PAWN, color)
            
            # Check for isolated pawns
            for pawn_sq in pawns:
                file = chess.square_file(pawn_sq)
                is_isolated = True
                # Check adjacent files for friendly pawns
                for adj_file in [file - 1, file + 1]:
                    if 0 <= adj_file <= 7:
                        for rank in range(8):
                            sq = chess.square(adj_file, rank)
                            piece = board.piece_at(sq)
                            if piece and piece.piece_type == chess.PAWN and piece.color == color:
                                is_isolated = False
                                break
                    if not is_isolated:
                        break
                if is_isolated:
                    pawn_structure_issues.append(f"{color.name.capitalize()} isolated pawn on {chess.square_name(pawn_sq)}")

            # Check for doubled pawns
            for file in range(8):
                pawns_on_file = [sq for sq in pawns if chess.square_file(sq) == file]
                if len(pawns_on_file) >= 2:
                    pawn_structure_issues.append(f"{color.name.capitalize()} doubled pawns on {chess.file_name(file)} file")

            # Check for backward pawns (simplified: a pawn that cannot be defended by another pawn)
            # This is a very basic check and can be improved.
            for pawn_sq in pawns:
                file = chess.square_file(pawn_sq)
                rank = chess.square_rank(pawn_sq)
                is_backward = True
                
                # Check if there are no friendly pawns on adjacent files on the same or higher rank
                for adj_file in [file - 1, file + 1]:
                    if 0 <= adj_file <= 7:
                        for r in range(rank + (1 if color == chess.WHITE else -1), (8 if color == chess.WHITE else -1), (1 if color == chess.WHITE else -1)):
                            if 0 <= r <= 7:
                                sq = chess.square(adj_file, r)
                                piece = board.piece_at(sq)
                                if piece and piece.piece_type == chess.PAWN and piece.color == color:
                                    is_backward = False
                                    break
                        if not is_backward:
                            break
                
                # Also check if the pawn is on an open file and cannot be advanced
                can_advance = False
                if color == chess.WHITE and rank < 7:
                    if not board.piece_at(chess.square(file, rank + 1)):
                        can_advance = True
                elif color == chess.BLACK and rank > 0:
                    if not board.piece_at(chess.square(file, rank - 1)):
                        can_advance = True

                if is_backward and not can_advance: # If it's backward and cannot advance
                    pawn_structure_issues.append(f"{color.name.capitalize()} backward pawn on {chess.square_name(pawn_sq)}")

        return list(set(pawn_structure_issues))

    def _analyze_space_advantage(self, board: chess.Board) -> List[str]:
        """Analyzes space advantage based on pawn control of central squares and piece mobility."""
        space_themes = []
        
        # Define central squares
        central_squares = [chess.E4, chess.D4, chess.E5, chess.D5]
        
        white_controlled_center = 0
        black_controlled_center = 0
        
        # Count controlled central squares
        for sq in central_squares:
            if board.is_attacked_by(chess.WHITE, sq):
                white_controlled_center += 1
            if board.is_attacked_by(chess.BLACK, sq):
                black_controlled_center += 1
        
        if white_controlled_center > black_controlled_center + 1:
            space_themes.append("White has a space advantage in the center")
        elif black_controlled_center > white_controlled_center + 1:
            space_themes.append("Black has a space advantage in the center")
            
        # Consider piece mobility as an indicator of space
        white_mobility = sum(len(list(board.legal_moves)) for piece_type in chess.PIECE_TYPES if piece_type != chess.KING for sq in board.pieces(piece_type, chess.WHITE))
        black_mobility = sum(len(list(board.legal_moves)) for piece_type in chess.PIECE_TYPES if piece_type != chess.KING for sq in board.pieces(piece_type, chess.BLACK))

        # This is a very rough approximation, a more accurate mobility check would be complex
        if white_mobility > black_mobility * 1.5: # If white has significantly more moves
            space_themes.append("White has greater piece mobility")
        elif black_mobility > white_mobility * 1.5:
            space_themes.append("Black has greater piece mobility")

        return list(set(space_themes))

    def _analyze_weaknesses(self, board: chess.Board) -> List[str]:
        """Identifies positional weaknesses like weak squares and weak pawns."""
        weaknesses = []

        # 1. Weak Squares (squares that cannot be defended by pawns and are attacked by opponent's pieces)
        for square in chess.SQUARES:
            # Check if the square is attacked by the opponent
            if board.is_attacked_by(not board.turn, square):
                # Check if the square is not defended by a friendly pawn
                is_defended_by_pawn = False
                for pawn_sq in board.pieces(chess.PAWN, board.turn):
                    if board.attacks(pawn_sq) & chess.SquareSet([square]):
                        is_defended_by_pawn = True
                        break
                
                if not is_defended_by_pawn:
                    weaknesses.append(f"Weak square on {chess.square_name(square)}")

        # 2. Weak Pawns (isolated, doubled, backward - already covered in _analyze_pawn_structure, but can be re-emphasized)
        # This will call the more detailed pawn structure analysis
        pawn_weaknesses = self._analyze_pawn_structure(board)
        weaknesses.extend(pawn_weaknesses)

        return list(set(weaknesses))

    def _detect_threats(self, board: chess.Board) -> List[str]:
        """Detects immediate threats to pieces for the current player."""
        threats = []
        
        # Iterate through all squares on the board
        for square in chess.SQUARES:
            piece = board.piece_at(square)
            
            # If there's an opponent's piece on the square
            if piece and piece.color != board.turn:
                # Check if this piece is attacked by the current player
                if board.is_attacked_by(board.turn, square):
                    # Check if the piece is undefended or underdefended
                    attackers = board.attackers(board.turn, square)
                    defenders = board.defenders(board.turn, square)
                    
                    # If attackers outnumber defenders, it's a threat
                    if len(attackers) > len(defenders):
                        threats.append(f"Threat: {piece.symbol()} on {chess.square_name(square)} is under attack and undefended/underdefended")
                    elif len(attackers) > 0 and len(defenders) == 0: # Attacked and undefended
                        threats.append(f"Threat: {piece.symbol()} on {chess.square_name(square)} is attacked and undefended")

        return list(set(threats))

    

    def get_position_themes(self, fen: str) -> List[str]:
        """Returns strategic and tactical themes for a position."""
        board = chess.Board(fen)
        themes = []
        themes.extend(self._detect_tactical_motifs(board))
        themes.extend(self._analyze_strategic_themes(board))
        return list(set(themes))

class PuzzleManager:
    def __init__(self):
        self.puzzles = self._load_puzzles()
        self.active_games = {}
        self.stockfish_path = self._find_stockfish()
        self.engine = None
        self._init_engine()
        
        # Initialize ChessAnalyzer with error handling
        try:
            self.chess_analyzer = ChessAnalyzer(self.stockfish_path)
        except Exception as e:
            logger.error(f"Could not initialize ChessAnalyzer: {e}. AI analysis features will be unavailable.")
            self.chess_analyzer = None
        
        # Analysis cache to prevent redundant Stockfish calls
        self.analysis_cache = {}
        self.good_moves_cache = {}
        self.cache_max_size = 100  # Limit cache size
        self.cache_hits = 0
        self.cache_misses = 0
        self.good_moves_cache_hits = 0
        self.good_moves_cache_misses = 0
    
    def _find_stockfish(self) -> str:
        """Find Stockfish executable"""
        # Priority path - user's specific Stockfish 17 binary
        stockfish_17_path = r"C:\Stockfish\stockfish\stockfish-windows-x86-64-avx2.exe"
        
        possible_paths = [
            stockfish_17_path,  # Stockfish 17 first priority
            r"C:\Stockfish\stockfish.exe",  # Alternative name
            "stockfish",
            "C:\\Program Files\\Stockfish\\stockfish.exe",
            "C:\\stockfish\\stockfish.exe",
            "C:\\Users\\ADMIN\\stockfish\\stockfish.exe",
            r"C:\Users\ADMIN\Desktop\BanksiaGui-0.58-win64\BanksiaGui-0.58-win64\bsg-engines\stockfish_15.1_x64_bmi2.exe",  # Fallback to old version
            "/usr/local/bin/stockfish",
            "/usr/bin/stockfish"
        ]
        
        for path in possible_paths:
            if os.path.exists(path):
                logger.info(f"Found Stockfish at: {path}")
                return path
        
        # Try to find in PATH
        try:
            import subprocess
            result = subprocess.run(['where', 'stockfish'], capture_output=True, text=True, shell=True)
            if result.returncode == 0:
                found_path = result.stdout.strip().split('\n')[0]
                logger.info(f"Found Stockfish in PATH: {found_path}")
                return found_path
        except:
            pass
            
        logger.warning("Stockfish not found. Using python-chess evaluation only.")
        return None
    
    def _init_engine(self):
        """Initialize Stockfish engine"""
        if self.stockfish_path and os.path.exists(self.stockfish_path):
            try:
                logger.info(f"Initializing PuzzleManager Stockfish engine at: {self.stockfish_path}")
                self.engine = _create_engine_windows_safe(self.stockfish_path)
                if self.engine:
                    logger.info("PuzzleManager engine created, configuring...")
                    # Configure engine settings for puzzle analysis
                    self.engine.configure({
                        "Hash": 128,  # 128MB hash table
                        "Threads": 2,  # Use 2 threads
                        "Skill Level": 20  # Maximum skill level
                    })
                    logger.info(f"PuzzleManager Stockfish engine initialized successfully at {self.stockfish_path}")
                else:
                    logger.error("Failed to create PuzzleManager engine")
                    self.engine = None
            except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
                logger.error(f"Chess engine error initializing PuzzleManager: {str(ee)} | {repr(ee)}. Some features may be unavailable.")
                self.engine = None
            except Exception as e:
                logger.error(f"General error initializing PuzzleManager Stockfish: {str(e)} | {repr(e)} | {type(e).__name__}. Some features may be unavailable.")
                import traceback
                logger.error(f"Full traceback: {traceback.format_exc()}")
                self.engine = None
        else:
            logger.warning(f"Stockfish path not found or invalid for PuzzleManager: {self.stockfish_path}. Some features may be unavailable.")
            self.engine = None

    def close_engine(self):
        """Close the Stockfish engine"""
        try:
            if hasattr(self, 'engine') and self.engine:
                self.engine.quit()
                logger.info("PuzzleManager Stockfish engine closed successfully")
        except Exception as e:
            logger.warning(f"Error closing PuzzleManager engine: {e}")
        finally:
            self.engine = None

    def _check_puzzle_engine_health(self):
        if not self.engine:
            logger.warning("PuzzleManager engine is not initialized. Attempting to re-initialize.")
            self._init_engine()
            if not self.engine:
                raise RuntimeError("PuzzleManager engine could not be re-initialized.")
            return

        try:
            self.engine.ping()
            logger.debug("PuzzleManager engine is healthy.")
        except Exception as e:
            logger.error(f"PuzzleManager engine is unresponsive: {e}. Attempting to re-initialize.")
            self.close_engine()
            self._init_engine()
            if not self.engine:
                raise RuntimeError("PuzzleManager engine could not be re-initialized after unresponsiveness.")
    
    def _load_puzzles(self) -> List[Puzzle]:
        """Load fallback puzzles for when generation fails"""
        fallback_puzzles = [
            Puzzle(
                id="fallback_001",
                fen="r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
                solution=["Bxf7+", "Ke7", "Bxe8"],
                difficulty="easy",
                themes=["fork", "tactics"],
                description="Find the move that forks the king and rook!",
                rating=1200
            ),
            Puzzle(
                id="fallback_002", 
                fen="r1bq1rk1/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 0 8",
                solution=["Bxc6", "bxc6", "Nxe5"],
                difficulty="medium",
                themes=["tactics", "material"],
                description="How can White win material with a tactical sequence?",
                rating=1500
            ),
            Puzzle(
                id="fallback_003",
                fen="2kr3r/pp1b1ppp/2p1pn2/3p4/3P4/2N1PN2/PP3PPP/R1B1K2R w KQ - 0 10",
                solution=["Nxd5", "cxd5", "Bxd5"],
                difficulty="hard", 
                themes=["sacrifice", "tactics"],
                description="Find the knight sacrifice that leads to a winning attack!",
                rating=1800
            ),
            Puzzle(
                id="fallback_004",
                fen="rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2",
                solution=["Nf3"],
                difficulty="easy",
                themes=["opening", "development"],
                description="What's the best developing move following the King's Pawn opening?",
                rating=1000
            ),
            Puzzle(
                id="fallback_005",
                fen="r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
                solution=["Ng5"],
                difficulty="medium",
                themes=["tactics", "attack"],
                description="Find the aggressive move that threatens checkmate!",
                rating=1400
            ),
            Puzzle(
                id="fallback_006",
                fen="r2qkb1r/ppp2ppp/2n1bn2/2bpp3/4P3/2NP1N2/PPP2PPP/R1BQKB1R w KQkq - 0 6",
                solution=["Nxe5"],
                difficulty="medium",
                themes=["tactics", "material"],
                description="How can White exploit the pinned knight?",
                rating=1500
            ),
            Puzzle(
                id="fallback_007",
                fen="8/8/8/8/8/2K5/2P5/2k5 w - - 0 1",
                solution=["Kd3"],
                difficulty="hard",
                themes=["endgame", "pawn"],
                description="Find the key move to promote the pawn in this king and pawn endgame!",
                rating=1700
            ),
            Puzzle(
                id="fallback_008",
                fen="r1bq1rk1/ppp2ppp/2n1bn2/2bpp3/4P3/2NP1N2/PPP2PPP/R1BQKB1R w KQ - 0 8",
                solution=["Bxf7+"],
                difficulty="easy",
                themes=["checkmate", "tactics"],
                description="Find the move that leads to checkmate in 2!",
                rating=1300
            ),
        ]
        return fallback_puzzles
    
    def generate_random_position(self, difficulty: str = "medium") -> chess.Board:
        """Generate a random tactical position using various methods"""
        methods = [
            self._generate_opening_position,
            self._generate_middlegame_position,
            self._generate_endgame_position,
            self._generate_tactical_position
        ]
        
        # Try different generation methods
        for _ in range(10):  # Max 10 attempts
            try:
                method = random.choice(methods)
                board = method(difficulty)
                if self._is_valid_puzzle_position(board):
                    return board
            except Exception as e:
                logger.warning(f"Position generation failed: {e}")
                continue
        
        # Fallback to a known good position
        return chess.Board("r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4")
    
    def _generate_opening_position(self, difficulty: str) -> chess.Board:
        """Generate opening position with tactical opportunities"""
        board = chess.Board()
        
        # Common opening moves that lead to tactics
        opening_sequences = {
            "easy": [
                ["e4", "e5", "Nf3", "Nc6", "Bc4", "f5"],  # King's Gambit declined
                ["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6"],  # Spanish opening
                ["d4", "d5", "c4", "e6", "Nc3", "Nf6"],  # Queen's Gambit
            ],
            "medium": [
                ["e4", "c5", "Nf3", "d6", "d4", "cxd4", "Nxd4", "Nf6"],  # Sicilian
                ["e4", "e6", "d4", "d5", "Nc3", "Bb4"],  # French Defense
                ["d4", "Nf6", "c4", "g6", "Nc3", "Bg7"],  # King's Indian
            ],
            "hard": [
                ["e4", "c5", "Nf3", "Nc6", "d4", "cxd4", "Nxd4", "g6", "c4"],  # Accelerated Dragon
                ["d4", "d5", "c4", "c6", "Nf3", "Nf6", "Nc3", "dxc4"],  # Slav Defense
                ["e4", "e5", "f4", "exf4", "Nf3", "g5"],  # King's Gambit accepted
            ]
        }
        
        sequences = opening_sequences.get(difficulty, opening_sequences["medium"])
        sequence = random.choice(sequences)
        
        for move_san in sequence:
            try:
                move = board.parse_san(move_san)
                board.push(move)
            except:
                break
        
        return board
    
    def _generate_middlegame_position(self, difficulty: str) -> chess.Board:
        """Generate middlegame position with tactical themes"""
        board = chess.Board()
        
        # Play 15-25 random but reasonable moves
        move_count = random.randint(15, 25)
        
        for _ in range(move_count):
            legal_moves = list(board.legal_moves)
            if not legal_moves:
                break
            
            # Bias towards more tactical moves
            weighted_moves = []
            for move in legal_moves:
                weight = 1
                
                # Prefer captures
                if board.is_capture(move):
                    weight += 3
                
                # Prefer checks
                board.push(move)
                if board.is_check():
                    weight += 2
                board.pop()
                
                # Prefer central moves
                if move.to_square in [chess.E4, chess.E5, chess.D4, chess.D5]:
                    weight += 1
                
                weighted_moves.extend([move] * weight)
            
            if weighted_moves:
                move = random.choice(weighted_moves)
                board.push(move)
        
        return board
    
    def _generate_endgame_position(self, difficulty: str) -> chess.Board:
        """Generate endgame position"""
        board = chess.Board()
        board.clear()
        
        # Place kings
        white_king = random.choice([chess.E1, chess.G1, chess.E2, chess.F2, chess.G2])
        black_king = random.choice([chess.E8, chess.G8, chess.E7, chess.F7, chess.G7])
        
        board.set_piece_at(white_king, chess.Piece(chess.KING, chess.WHITE))
        board.set_piece_at(black_king, chess.Piece(chess.KING, chess.BLACK))
        
        # Add some pieces based on difficulty
        piece_counts = {
            "easy": {"pawns": 2, "pieces": 1},
            "medium": {"pawns": 3, "pieces": 2},
            "hard": {"pawns": 4, "pieces": 3}
        }
        
        counts = piece_counts.get(difficulty, piece_counts["medium"])
        
        # Add random pieces
        empty_squares = [sq for sq in chess.SQUARES if board.piece_at(sq) is None]
        
        for _ in range(counts["pawns"]):
            if len(empty_squares) < 2:
                break
            square = random.choice(empty_squares)
            empty_squares.remove(square)
            color = random.choice([chess.WHITE, chess.BLACK])
            board.set_piece_at(square, chess.Piece(chess.PAWN, color))
        
        for _ in range(counts["pieces"]):
            if len(empty_squares) < 2:
                break
            square = random.choice(empty_squares)
            empty_squares.remove(square)
            color = random.choice([chess.WHITE, chess.BLACK])
            piece_type = random.choice([chess.ROOK, chess.QUEEN, chess.BISHOP, chess.KNIGHT])
            board.set_piece_at(square, chess.Piece(piece_type, color))
        
        return board
    
    def _generate_tactical_position(self, difficulty: str) -> chess.Board:
        """Generate position with specific tactical themes"""
        board = chess.Board()
        
        # Start with a random opening
        for _ in range(random.randint(8, 15)):
            legal_moves = list(board.legal_moves)
            if not legal_moves:
                break
            board.push(random.choice(legal_moves))
        
        return board
    
    def _is_valid_puzzle_position(self, board: chess.Board) -> bool:
        """Check if position is suitable for a puzzle"""
        # Basic validity checks
        if board.is_checkmate() or board.is_stalemate():
            return False
        
        # Should have reasonable material
        white_material = sum(self._piece_values.get(piece.piece_type, 0) 
                           for piece in board.piece_map().values() 
                           if piece.color == chess.WHITE)
        black_material = sum(self._piece_values.get(piece.piece_type, 0) 
                           for piece in board.piece_map().values() 
                           if piece.color == chess.BLACK)
        
        # Material should be somewhat balanced
        material_diff = abs(white_material - black_material)
        if material_diff > 15:  # More than a rook difference
            return False
        
        # Should have some pieces left
        total_pieces = len(board.piece_map())
        if total_pieces < 8:  # Too few pieces
            return False
        
        return True
    
    _piece_values = {
        chess.PAWN: 1,
        chess.KNIGHT: 3,
        chess.BISHOP: 3,
        chess.ROOK: 5,
        chess.QUEEN: 9,
        chess.KING: 0
    }
    
    def generate_puzzle_from_position(self, board: chess.Board, difficulty: str) -> Puzzle:
        """Generate a puzzle from a chess position using Stockfish"""
        if not self.engine:
            # Fallback to random puzzle if no engine
            return random.choice(self.puzzles)
        
        try:
            self._check_puzzle_engine_health()
            # Get best move from Stockfish
            # Use time limit for faster puzzle generation
            info = self.engine.analyse(board, chess.engine.Limit(time=1.0, depth=12))
            best_move = info.get("pv", [None])[0]
            
            if not best_move:
                return random.choice(self.puzzles)
            
            best_move_san = board.san(best_move)
            
            # Create puzzle
            puzzle_id = f"generated_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{random.randint(1000, 9999)}"
            
            # Determine themes based on move type
            themes = self._analyze_move_themes(board, best_move)
            
            # Generate description
            description = self._generate_puzzle_description(board, best_move, themes)
            
            # Estimate rating based on difficulty and position complexity
            rating = self._estimate_puzzle_rating(board, difficulty, themes)
            
            puzzle = Puzzle(
                id=puzzle_id,
                fen=board.fen(),
                solution=[best_move_san],
                difficulty=difficulty,
                themes=themes,
                description=description,
                rating=rating
            )
            
            return puzzle
            
        except Exception as e:
            logger.error(f"Error generating puzzle: {e}")
            return random.choice(self.puzzles)
    
    def _analyze_move_themes(self, board: chess.Board, move: chess.Move) -> List[str]:
        """Analyze what tactical themes are present in the move"""
        themes = []
        
        # Check if it's a capture
        if board.is_capture(move):
            themes.append("capture")
        
        # Check if it gives check
        board.push(move)
        if board.is_check():
            themes.append("check")
        
        # Check if it's checkmate
        if board.is_checkmate():
            themes.append("checkmate")
        
        board.pop()
        
        # Check for forks, pins, skewers (simplified detection)
        piece = board.piece_at(move.from_square)
        if piece:
            if piece.piece_type in [chess.KNIGHT, chess.BISHOP, chess.ROOK, chess.QUEEN]:
                # Simple fork detection - attacks multiple pieces
                attacked_squares = board.attacks(move.to_square)
                valuable_targets = 0
                for square in attacked_squares:
                    target = board.piece_at(square)
                    if target and target.color != piece.color and target.piece_type != chess.PAWN:
                        valuable_targets += 1
                
                if valuable_targets >= 2:
                    themes.append("fork")
        
        # Add general themes
        themes.extend(["tactics", "puzzle"])
        
        return themes
    
    def _generate_puzzle_description(self, board: chess.Board, move: chess.Move, themes: List[str]) -> str:
        """Generate a description for the puzzle"""
        turn_color = "White" if board.turn == chess.WHITE else "Black"
        
        if "checkmate" in themes:
            return f"Find the checkmate for {turn_color} in this position!"
        elif "check" in themes:
            return f"Find the best check for {turn_color} to gain an advantage"
        elif "fork" in themes:
            return f"Find the winning fork that attacks multiple pieces"
        elif "capture" in themes:
            return f"Find the best capture for {turn_color} to win material"
        else:
            # Generate more specific descriptions based on position
            if board.is_check():
                return f"{turn_color} is in check - find the best way to escape!"
            elif len(list(board.legal_moves)) < 10:
                return f"Limited options for {turn_color} - find the strongest move!"
            else:
                return f"Find the best move for {turn_color} in this position"
    
    def _estimate_puzzle_rating(self, board: chess.Board, difficulty: str, themes: List[str]) -> int:
        """Estimate puzzle rating based on difficulty and complexity"""
        base_ratings = {
            "easy": 1200,
            "medium": 1500,
            "hard": 1800
        }
        
        rating = base_ratings.get(difficulty, 1500)
        
        # Adjust based on themes
        if "checkmate" in themes:
            rating += 200
        if "fork" in themes:
            rating += 100
        if "sacrifice" in themes:
            rating += 300
        
        # Add some randomness
        rating += random.randint(-100, 100)
        
        return max(800, min(2400, rating))  # Clamp between 800-2400
    
    def _get_cache_key(self, fen: str, depth: int) -> str:
        """Generate cache key for position analysis"""
        return f"{fen}|{depth}"
    
    def _get_cached_analysis(self, fen: str, depth: int) -> dict:
        """Get cached analysis if available"""
        cache_key = self._get_cache_key(fen, depth)
        
        if cache_key in self.analysis_cache:
            self.cache_hits += 1
            logger.info(f"🎯 Cache HIT for position (hits: {self.cache_hits}, misses: {self.cache_misses})")
            return self.analysis_cache[cache_key]
        
        self.cache_misses += 1
        logger.info(f"❌ Cache MISS for position (hits: {self.cache_hits}, misses: {self.cache_misses})")
        return None
    
    def _cache_analysis(self, fen: str, depth: int, analysis: dict):
        """Cache analysis result"""
        cache_key = self._get_cache_key(fen, depth)
        
        # Implement LRU-like cache management
        if len(self.analysis_cache) >= self.cache_max_size:
            # Remove oldest entry (simple FIFO for now)
            oldest_key = next(iter(self.analysis_cache))
            del self.analysis_cache[oldest_key]
            logger.info(f"🗑️ Removed oldest cache entry: {oldest_key[:20]}...")
        
        self.analysis_cache[cache_key] = analysis
        logger.info(f"💾 Cached analysis for position: {fen[:20]}... (cache size: {len(self.analysis_cache)})")
    
    def get_cache_stats(self) -> dict:
        """Get cache performance statistics"""
        total_requests = self.cache_hits + self.cache_misses
        hit_rate = (self.cache_hits / total_requests * 100) if total_requests > 0 else 0
        
        return {
            "cache_hits": self.cache_hits,
            "cache_misses": self.cache_misses,
            "hit_rate": round(hit_rate, 2),
            "cache_size": len(self.analysis_cache),
            "max_cache_size": self.cache_max_size
        }
    
    def clear_cache(self):
        """Clear analysis cache"""
        self.analysis_cache.clear()
        self.cache_hits = 0
        self.cache_misses = 0
        logger.info("🧹 Analysis cache cleared")
    
    def _create_emergency_puzzles(self) -> List[Puzzle]:
        """Create emergency fallback puzzles when loading fails"""
        return [
            Puzzle(
                id="emergency_001",
                fen="r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
                solution=["Bxf7+"],
                difficulty="easy",
                themes=["fork", "tactics"],
                description="White to move: Find the bishop move that forks the king and rook!",
                rating=1200
            ),
            Puzzle(
                id="emergency_002", 
                fen="r1bq1rk1/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQ1RK1 w - - 0 8",
                solution=["Bxc6"],
                difficulty="medium",
                themes=["tactics", "material"],
                description="White to move: Capture the knight to win material and disrupt Black's position",
                rating=1500
            ),
            Puzzle(
                id="emergency_003",
                fen="2kr3r/pp1b1ppp/2p1pn2/3p4/3P4/2N1PN2/PP3PPP/R1B1K2R w KQ - 0 10",
                solution=["Nxd5"],
                difficulty="hard", 
                themes=["sacrifice", "tactics"],
                description="White to move: Sacrifice the knight on d5 to open up Black's king position",
                rating=1800
            )
        ]
    
    def _create_emergency_puzzle(self, difficulty: str) -> Puzzle:
        """Create a single emergency puzzle"""
        emergency_puzzles = {
            "easy": Puzzle(
                id="emergency_easy",
                fen="rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1",
                solution=["e5"],
                difficulty="easy",
                themes=["opening", "center"],
                description="Black to move: Control the center with your pawn to e5",
                rating=1000
            ),
            "medium": Puzzle(
                id="emergency_medium", 
                fen="r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
                solution=["Bxf7+"],
                difficulty="medium",
                themes=["fork", "tactics"],
                description="White to move: Find the bishop sacrifice that forks king and rook",
                rating=1400
            ),
            "hard": Puzzle(
                id="emergency_hard",
                fen="r2qkb1r/pp2nppp/3p1n2/2pP4/2P1P3/2N2N2/PP3PPP/R1BQKB1R w KQkq c6 0 8",
                solution=["dxc6"],
                difficulty="hard",
                themes=["pawn", "tactics"],
                description="White to move: Break through with the pawn capture to open lines",
                rating=1700
            )
        }
        
        return emergency_puzzles.get(difficulty, emergency_puzzles["medium"])
    
    def _get_curated_puzzle_by_difficulty(self, difficulty: str) -> Puzzle:
        """Get curated puzzles organized by difficulty"""
        curated_puzzles = {
            "easy": [
                Puzzle(
                    id="easy_mate_001",
                    fen="6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
                    solution=["Re8#"],
                    difficulty="easy",
                    themes=["checkmate", "back_rank"],
                    description="White to move: Find the back rank checkmate in 1 move!",
                    rating=1200
                ),
                Puzzle(
                    id="easy_fork_001",
                    fen="r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
                    solution=["Bxf7+", "Ke7", "Bxe8"],
                    difficulty="easy",
                    themes=["fork", "tactics"],
                    description="White to move: Find the bishop fork that wins the exchange!",
                    rating=1300
                ),
                Puzzle(
                    id="easy_pin_001",
                    fen="r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
                    solution=["Bxc6+", "bxc6", "Nxe5"],
                    difficulty="easy",
                    themes=["pin", "tactics"],
                    description="White to move: Use the pin to win material!",
                    rating=1250
                ),
            ],
            "medium": [
                Puzzle(
                    id="medium_combo_001",
                    fen="r2qkb1r/pp2nppp/3p1n2/2pP4/2P1P3/2N2N2/PP3PPP/R1BQKB1R w KQkq c6 0 8",
                    solution=["Nxd5", "cxd5", "Bxd5", "Nxd5", "exd5"],
                    difficulty="medium",
                    themes=["combination", "sacrifice"],
                    description="White to move: Calculate the knight sacrifice that wins material!",
                    rating=1650
                ),
                Puzzle(
                    id="medium_attack_001",
                    fen="r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQ - 0 6",
                    solution=["Bxf7+", "Kh8", "Ng5", "Nxe4", "Qh5"],
                    difficulty="medium",
                    themes=["attack", "sacrifice"],
                    description="White to move: Launch a devastating attack on the king!",
                    rating=1700
                ),
                Puzzle(
                    id="medium_endgame_001",
                    fen="8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
                    solution=["Rb1", "Rh1+", "Ka6", "Ra1+", "Kb7"],
                    difficulty="medium",
                    themes=["endgame", "technique"],
                    description="White to move: Find the precise endgame technique to win!",
                    rating=1600
                ),
            ],
            "hard": [
                Puzzle(
                    id="hard_masterpiece_001",
                    fen="r1bq1rk1/ppp2ppp/2n1bn2/2bp4/3P4/2N1PN2/PPP2PPP/R1BQKB1R w KQ - 0 8",
                    solution=["Nxe5", "Nxe5", "dxe5", "Nd7", "Qh5", "g6", "Qh6"],
                    difficulty="hard",
                    themes=["masterpiece", "attack", "sacrifice"],
                    description="White to move: Find the brilliant sacrificial attack leading to mate!",
                    rating=2100
                ),
                Puzzle(
                    id="hard_deep_001",
                    fen="r2q1rk1/ppp2ppp/2n1bn2/2bp4/3P4/2N1PN2/PPP2PPP/R1BQKB1R w KQ - 0 8",
                    solution=["Bxf7+", "Kh8", "Ng5", "Bxg5", "Qh5", "h6", "Bxg5", "hxg5", "Qxg5"],
                    difficulty="hard",
                    themes=["deep", "calculation", "attack"],
                    description="White to move: Calculate the deep tactical sequence (6+ moves)!",
                    rating=2200
                ),
                Puzzle(
                    id="hard_study_001",
                    fen="8/8/1p1r4/pPp1p1p1/P1P1P1P1/3K4/8/3R4 w - - 0 1",
                    solution=["Rd5", "Rxd5+", "cxd5", "Kd7", "Kd4", "Kd6", "b6"],
                    difficulty="hard",
                    themes=["endgame", "study", "precision"],
                    description="White to move: Solve this endgame study with perfect technique!",
                    rating=2000
                ),
            ]
        }
        
        puzzles = curated_puzzles.get(difficulty, curated_puzzles["medium"])
        return random.choice(puzzles) if puzzles else None
    
    def evaluate_move(self, puzzle_id: str, move: str, time_taken: float, current_fen: str = None) -> Dict[str, Any]:
        """Evaluate a submitted move for a puzzle with intelligent analysis"""
        try:
            # Basic validation
            if not move or not puzzle_id:
                return {
                    "correct": False,
                    "score": 0,
                    "feedback": "Invalid move or puzzle ID",
                    "best_move": None
                }
            
            # Get engine analysis for the position if FEN provided
            best_move = None
            is_correct = False
            
            if current_fen and self.engine:
                try:
                    # Get the best move from Stockfish
                    analysis = self.get_engine_analysis(current_fen)
                    if analysis:
                        best_move = analysis.get('best_move')
                        # Check if player's move matches the best move
                        is_correct = move.lower() == best_move.lower() if best_move else False
                        
                        # Also check if it's among the top 3 moves (acceptable moves)
                        if not is_correct and 'variations' in analysis:
                            top_moves = [var.lower() for var in analysis['variations'][:3]]
                            is_correct = move.lower() in top_moves
                            
                except Exception as e:
                    logger.error(f"Error analyzing move with engine: {e}")
            
            # Fallback to simple pattern matching if no engine analysis
            if best_move is None:
                common_good_moves = [
                    "Bxf7+", "Nxe5", "Qh5", "Rxd8+", "Bxc6", "Nxd5", 
                    "e5", "dxc6", "Qxf7#", "Rd8#", "O-O", "O-O-O"
                ]
                is_correct = move in common_good_moves
                best_move = "unknown"
            
            # Calculate score based on correctness and time
            base_score = 10 if is_correct else -2
            time_bonus = max(0, 5 - time_taken) if is_correct else 0
            total_score = base_score + time_bonus
            
            return {
                "correct": is_correct,
                "score": int(total_score),
                "feedback": "Move evaluated",  # Will be replaced by AI feedback
                "time_taken": time_taken,
                "puzzle_id": puzzle_id,
                "best_move": best_move,
                "player_move": move
            }
            
        except Exception as e:
            logger.error(f"Error evaluating move: {e}")
            return {
                "correct": False,
                "score": 0,
                "feedback": "Error evaluating move",
                "best_move": None,
                "player_move": move
            }
    
    def start_game(self, user_id: str, time_limit: int = 300) -> str:
        """Start a new puzzle rush game"""
        game_id = f"game_{user_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
        
        game_session = GameSession(
            game_id=game_id,
            user_id=user_id,
            start_time=datetime.now(),
            time_limit=time_limit,
            score=0,
            puzzles_solved=0,
            current_streak=0
        )
        
        self.active_games[game_id] = game_session
        logger.info(f"Started game {game_id} for user {user_id}")
        
        return game_id
    
    def end_game(self, game_id: str) -> Dict[str, Any]:
        """End a game and return results"""
        if game_id not in self.active_games:
            raise ValueError("Game not found")
        
        game = self.active_games[game_id]
        end_time = datetime.now()
        duration = (end_time - game.start_time).total_seconds()
        
        results = {
            "game_id": game_id,
            "user_id": game.user_id,
            "final_score": game.score,
            "puzzles_solved": game.puzzles_solved,
            "duration": duration,
            "average_time_per_puzzle": duration / max(1, game.puzzles_solved)
        }
        
        # Clean up
        del self.active_games[game_id]
        
        logger.info(f"Ended game {game_id} with score {game.score}")
        return results
    
    def get_user_stats(self, user_id: str) -> Dict[str, Any]:
        """Get user statistics"""
        # For demo purposes, return mock stats
        # In a real app, you'd query a database
        return {
            "user_id": user_id,
            "total_puzzles_solved": random.randint(50, 500),
            "average_rating": random.randint(1200, 1800),
            "best_streak": random.randint(5, 25),
            "total_games": random.randint(10, 100),
            "win_rate": round(random.uniform(0.6, 0.9), 2)
        }
    
    def get_random_puzzle(self, difficulty: str = "medium") -> Puzzle:
        """Get a dynamically generated puzzle based on difficulty with intelligent selection"""
        try:
            logger.info(f"🎯 Generating {difficulty} difficulty puzzle...")
            
            # First ensure we have fallback puzzles
            if not self.puzzles:
                logger.warning("No fallback puzzles loaded, creating emergency puzzles")
                self.puzzles = self._create_emergency_puzzles()
            
            # Try to generate a difficulty-appropriate puzzle
            try:
                puzzle = self._generate_difficulty_based_puzzle(difficulty)
                if puzzle:
                    logger.info(f"✅ Generated {difficulty} puzzle: {puzzle.id}")
                    return puzzle
            except Exception as gen_error:
                logger.warning(f"Difficulty-based puzzle generation failed: {gen_error}")
            
            # Fallback to curated puzzles by difficulty
            curated_puzzle = self._get_curated_puzzle_by_difficulty(difficulty)
            if curated_puzzle:
                logger.info(f"📚 Using curated {difficulty} puzzle: {curated_puzzle.id}")
                return curated_puzzle
            
            # Last resort emergency puzzle
            logger.error("No puzzles available, creating emergency puzzle")
            return self._create_emergency_puzzle(difficulty)
            
        except Exception as e:
            logger.error(f"Critical error in get_random_puzzle: {e}")
            return self._create_emergency_puzzle(difficulty)
    
    def _generate_difficulty_based_puzzle(self, difficulty: str) -> Puzzle:
        """Generate puzzles based on specific difficulty requirements"""
        max_attempts = 10
        
        for attempt in range(max_attempts):
            try:
                if difficulty == "easy":
                    puzzle = self._generate_easy_puzzle()
                elif difficulty == "medium":
                    puzzle = self._generate_medium_puzzle()
                elif difficulty == "hard":
                    puzzle = self._generate_hard_puzzle()
                else:
                    puzzle = self._generate_medium_puzzle()  # Default
                
                if puzzle and self._validate_puzzle_difficulty(puzzle, difficulty):
                    return puzzle
                    
            except Exception as e:
                logger.warning(f"Attempt {attempt + 1} failed: {e}")
                continue
        
        return None
    
    def _generate_easy_puzzle(self) -> Puzzle:
        """Generate easy puzzles: 1-2 move checkmates, basic tactics"""
        # Easy puzzle positions with clear tactical themes
        easy_positions = [
            # Back rank mate setup
            "6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1",
            # Simple fork
            "r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
            # Basic pin
            "r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
            # Simple discovery
            "r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
        ]
        
        fen = random.choice(easy_positions)
        board = chess.Board(fen)
        
        return self._create_puzzle_from_analysis(board, "easy", ["checkmate", "tactics", "beginner"])
    
    def _generate_medium_puzzle(self) -> Puzzle:
        """Generate medium puzzles: 2-4 move combinations, intermediate tactics"""
        # Medium puzzle positions requiring deeper calculation
        medium_positions = [
            # Complex tactical sequence
            "r2qkb1r/pp2nppp/3p1n2/2pP4/2P1P3/2N2N2/PP3PPP/R1BQKB1R w KQkq c6 0 8",
            # Sacrifice for advantage
            "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQ - 0 6",
            # Positional sacrifice
            "r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4",
            # Complex endgame
            "8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1",
        ]
        
        fen = random.choice(medium_positions)
        board = chess.Board(fen)
        
        return self._create_puzzle_from_analysis(board, "medium", ["combination", "tactics", "intermediate"])
    
    def _generate_hard_puzzle(self) -> Puzzle:
        """Generate hard puzzles: 4+ move sequences, GM-level tactics"""
        # Hard puzzle positions requiring deep calculation
        hard_positions = [
            # Complex sacrificial attack
            "r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQ1RK1 w - - 0 8",
            # Deep tactical sequence
            "r2q1rk1/ppp2ppp/2n1bn2/2bp4/3P4/2N1PN2/PPP2PPP/R1BQKB1R w KQ - 0 8",
            # Positional masterpiece
            "r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 0 6",
            # Endgame study
            "8/8/1p1r4/pPp1p1p1/P1P1P1P1/3K4/8/3R4 w - - 0 1",
        ]
        
        fen = random.choice(hard_positions)
        board = chess.Board(fen)
        
        return self._create_puzzle_from_analysis(board, "hard", ["masterpiece", "deep", "advanced"])
    
    def _create_puzzle_from_analysis(self, board: chess.Board, difficulty: str, themes: list) -> Puzzle:
        """Create a puzzle from a position using engine analysis"""
        if not self.engine:
            logger.warning("Stockfish engine not available for puzzle creation. Returning emergency puzzle.")
            return self._create_emergency_puzzle(difficulty)
        
        try:
            # Get engine analysis
            depth = self._get_difficulty_depth(difficulty)
            # Use time limit for faster analysis
            time_limit = 1.5  # 1.5 seconds max
            info = self.engine.analyse(board, chess.engine.Limit(time=time_limit, depth=min(depth, 12)))
            
            if not info or not info.get("pv"):
                return self._create_emergency_puzzle(difficulty)
            
            best_move = info["pv"][0]
            best_move_san = board.san(best_move)
            
            # Create solution sequence based on difficulty
            solution = self._create_solution_sequence(board, info, difficulty)
            
            # Generate description
            description = self._generate_difficulty_description(board, best_move, difficulty, themes)
            
            # Estimate rating
            rating = self._estimate_difficulty_rating(difficulty, themes)
            
            puzzle_id = f"{difficulty}_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{random.randint(1000, 9999)}"
            
            return Puzzle(
                id=puzzle_id,
                fen=board.fen(),
                solution=solution,
                difficulty=difficulty,
                themes=themes,
                description=description,
                rating=rating
            )
            
        except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
            logger.error(f"Stockfish engine error creating puzzle from analysis: {ee}")
            self.engine = None # Mark engine as bad
            return self._create_emergency_puzzle(difficulty)
        except Exception as e:
            logger.error(f"Error creating puzzle from analysis: {e}")
            return self._create_emergency_puzzle(difficulty)
    
    def _get_difficulty_depth(self, difficulty: str) -> int:
        """Get appropriate engine depth for difficulty"""
        base_depth = settings_manager.get_engine_depth()
        
        if difficulty == "easy":
            return max(6, base_depth - 3)  # Shallower for simpler puzzles
        elif difficulty == "medium":
            return base_depth  # Standard depth
        elif difficulty == "hard":
            return min(16, base_depth + 4)  # Deeper but capped at 16 for reasonable speed
        else:
            return base_depth
    
    def _create_solution_sequence(self, board: chess.Board, info: dict, difficulty: str) -> list:
        """Create solution sequence based on difficulty"""
        pv = info.get("pv", [])
        
        if difficulty == "easy":
            # Easy: 1-2 moves
            return [board.san(move) for move in pv[:2]]
        elif difficulty == "medium":
            # Medium: 2-4 moves
            return [board.san(move) for move in pv[:4]]
        elif difficulty == "hard":
            # Hard: 3-6 moves
            return [board.san(move) for move in pv[:6]]
        else:
            return [board.san(move) for move in pv[:3]]
    
    def _generate_difficulty_description(self, board: chess.Board, move: chess.Move, difficulty: str, themes: list) -> str:
        """Generate difficulty-appropriate descriptions"""
        turn = "White" if board.turn else "Black"
        
        if difficulty == "easy":
            descriptions = [
                f"{turn} to move: Find the checkmate in 1-2 moves!",
                f"{turn} to move: Spot the simple tactic that wins material",
                f"{turn} to move: Find the basic combination",
                f"{turn} to move: Look for the obvious winning move"
            ]
        elif difficulty == "medium":
            descriptions = [
                f"{turn} to move: Calculate the winning combination (2-4 moves)",
                f"{turn} to move: Find the tactical sequence that gives a decisive advantage",
                f"{turn} to move: Solve this intermediate-level puzzle",
                f"{turn} to move: Look for the forcing continuation"
            ]
        elif difficulty == "hard":
            descriptions = [
                f"{turn} to move: Find the brilliant sacrificial attack!",
                f"{turn} to move: Calculate the deep tactical sequence (4+ moves)",
                f"{turn} to move: Solve this grandmaster-level puzzle",
                f"{turn} to move: Find the hidden tactical masterpiece"
            ]
        else:
            descriptions = [f"{turn} to move: Find the best move"]
        
        return random.choice(descriptions)
    
    def _estimate_difficulty_rating(self, difficulty: str, themes: list) -> int:
        """Estimate puzzle rating based on difficulty"""
        base_ratings = {
            "easy": random.randint(800, 1400),
            "medium": random.randint(1400, 1800),
            "hard": random.randint(1800, 2400)
        }
        
        rating = base_ratings.get(difficulty, 1500)
        
        # Adjust based on themes
        if "checkmate" in themes:
            rating += random.randint(50, 150)
        if "sacrifice" in themes:
            rating += random.randint(100, 200)
        if "masterpiece" in themes:
            rating += random.randint(200, 300)
        
        return rating
    
    def _validate_puzzle_difficulty(self, puzzle: Puzzle, expected_difficulty: str) -> bool:
        """Validate that puzzle matches expected difficulty"""
        if not puzzle:
            return False
        
        solution_length = len(puzzle.solution)
        
        if expected_difficulty == "easy" and solution_length > 3:
            return False
        elif expected_difficulty == "medium" and (solution_length < 2 or solution_length > 5):
            return False
        elif expected_difficulty == "hard" and solution_length < 3:
            return False
        
        return True
    
    def get_position_evaluation(self, fen: str, depth: int = 15) -> Dict[str, Any]:
        """Get Stockfish evaluation of a position"""
        if not self.engine:
            logger.warning("Stockfish engine not available for position evaluation.")
            return {"score": None, "best_move": None, "evaluation": "Engine not available"}
        
        try:
            self._check_puzzle_engine_health()
            board = chess.Board(fen)
            # Use time limit for faster analysis
            time_limit = 1.5  # 1.5 seconds max
            info = self.engine.analyse(board, chess.engine.Limit(time=time_limit, depth=min(depth, 12)))
            
            score = info.get("score")
            best_move = info.get("pv", [None])[0]
            
            return {
                "score": str(score.relative) if score else None,
                "best_move": board.san(best_move) if best_move else None,
                "depth": depth,
                "evaluation": self._format_evaluation(score) if score else "Unknown"
            }
        except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
            logger.error(f"Stockfish engine error evaluating position: {ee}")
            self.engine = None # Mark engine as bad
            raise RuntimeError(f"Stockfish engine error: {ee}")
        except Exception as e:
            logger.error(f"Error evaluating position: {e}")
            raise
    
    def _format_evaluation(self, score) -> str:
        """Format Stockfish score for human reading"""
        if score.is_mate():
            mate_in = score.relative.mate()
            if mate_in > 0:
                return f"Mate in {mate_in}"
            else:
                return f"Mated in {abs(mate_in)}"
        else:
            centipawns = score.relative.score()
            if centipawns is None:
                return "Unknown"
            pawns = centipawns / 100
            if pawns > 0:
                return f"+{pawns:.2f}"
            else:
                return f"{pawns:.2f}"
    
    def get_engine_analysis(self, fen: str, force_refresh: bool = False, player_move_uci: Optional[str] = None) -> dict:
        """Get comprehensive Stockfish analysis for a position with caching"""
        if not self.engine:
            logger.warning("Stockfish engine not available for analysis.")
            raise RuntimeError("Stockfish engine not initialized or available.")
        
        try:
            self._check_puzzle_engine_health()
            board = chess.Board(fen)
            depth = settings_manager.get_engine_depth()
            
            # Check cache first (unless force refresh)
            if not force_refresh:
                cached_analysis = self._get_cached_analysis(fen, depth)
                if cached_analysis:
                    return cached_analysis
            
            # Perform fresh analysis
            logger.info(f"🏰 Running Stockfish analysis (depth: {depth}) for: {fen[:30]}...")
            start_time = datetime.now()
            
            # Use time limit instead of excessive depth for faster analysis
            time_limit = 2.0  # 2 seconds max
            info = self.engine.analyse(board, chess.engine.Limit(time=time_limit, depth=min(depth, 12)), multipv=3)
            
            analysis_time = (datetime.now() - start_time).total_seconds()
            logger.info(f"⏱️ Stockfish analysis completed in {analysis_time:.2f}s")
            
            if not info or not isinstance(info, list) or len(info) == 0:
                return None
            
            best_info = info[0]
            best_move = best_info.get("pv", [None])[0]
            
            if not best_move:
                return None
            
            best_move_san = board.san(best_move)
            score = best_info.get("score")
            
            # Analyze move type
            move_type = self._analyze_move_type(board, best_move)
            
            # Format evaluation
            evaluation = self._classify_evaluation_category(score) if score else "unclear"

            # Calculate move quality if a player move is provided
            move_quality = None
            centipawn_loss = None # Renamed eval_diff to centipawn_loss for clarity
            if player_move_uci:
                # 1. Get the evaluation of the best move from the current FEN
                # This is already available from the main analysis (best_info)
                best_move_score_cp = best_info.get("score").relative.score(mate_score=10000)

                # 2. Get the evaluation of the position after the player's move
                board_after_player_move = chess.Board(fen)
                try:
                    player_move = chess.Move.from_uci(player_move_uci)
                    if player_move in board_after_player_move.legal_moves:
                        board_after_player_move.push(player_move)
                        # Get evaluation after the player's move.
                        # This score is from the perspective of the *new* side to move (the opponent).
                        info_after_player_move = self.engine.analyse(board_after_player_move, chess.engine.Limit(time=1.0, depth=min(depth, 12)))
                        score_after_player_move_cp_opponent_perspective = info_after_player_move.get("score").relative.score(mate_score=10000)

                        # Convert opponent's perspective score back to the original player's perspective
                        player_move_score_cp_original_perspective = -score_after_player_move_cp_opponent_perspective

                        # Calculate Centipawn Loss (CPL)
                        centipawn_loss = best_move_score_cp - player_move_score_cp_original_perspective
                        move_quality = self._classify_move_quality(centipawn_loss)
                    else:
                        logger.warning(f"Illegal player move {player_move_uci} for FEN {fen}")
                except ValueError as e:
                    logger.error(f"Error parsing player move {player_move_uci}: {e}")

            analysis_result = {
                "best_move": best_move_san,
                "evaluation": evaluation,
                "move_type": move_type,
                "depth": depth,
                "raw_score": str(score) if score else None,
                "variations": [board.san(var.get("pv", [None])[0]) for var in info[:3] if var.get("pv")],
                "analysis_time": analysis_time,
                "cached": False,
                "move_quality": move_quality,
                "centipawn_loss": centipawn_loss
            }
            
            # Cache the result
            self._cache_analysis(fen, depth, analysis_result)
            
            return analysis_result
            
        except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
            logger.error(f"Stockfish engine error during analysis: {ee}")
            self.engine = None # Mark engine as bad
            raise RuntimeError(f"Stockfish engine error during analysis: {ee}")
        except Exception as e:
            logger.error(f"Error getting engine analysis: {e}")
            raise
    
    def _analyze_move_type(self, board: chess.Board, move: chess.Move) -> str:
        """Analyze what type of move this is"""
        piece = board.piece_at(move.from_square)
        target = board.piece_at(move.to_square)
        
        # Check for captures
        if target:
            return "capture"
        
        # Check for checks
        board.push(move)
        if board.is_check():
            if board.is_checkmate():
                board.pop()
                return "checkmate"
            board.pop()
            return "check"
        board.pop()
        
        # Check for castling
        if piece and piece.piece_type == chess.KING and abs(move.from_square - move.to_square) == 2:
            return "castling"
        
        # Check for pawn promotion
        if piece and piece.piece_type == chess.PAWN and (chess.square_rank(move.to_square) in [0, 7]):
            return "promotion"
        
        # Default to positional
        return "positional"
    
    def _classify_evaluation_category(self, score) -> str:
        """Classify evaluation into categories (e.g., winning, equal, losing)"""
        if score.is_mate():
            mate_in = score.relative.mate()
            if mate_in > 0:
                return f"Mate in {mate_in}"
            else:
                return f"Mated in {abs(mate_in)}"
        else:
            centipawns = score.relative.score()
            if centipawns is None:
                return "Unknown"
            
            if centipawns >= 500:  # 5 pawns or more
                return "Completely Winning"
            elif centipawns >= 200: # 2 pawns or more
                return "Winning"
            elif centipawns >= 50:  # 0.5 pawns or more
                return "Slightly Better"
            elif centipawns > -50: # Between -0.5 and +0.5 pawns
                return "Equal"
            elif centipawns > -200: # Between -0.5 and -2 pawns
                return "Slightly Worse"
            elif centipawns > -500: # Between -2 and -5 pawns
                return "Losing"
            else:
                return "Completely Losing"

    def _classify_move_quality(self, eval_diff: float) -> str:
        """Classify move quality based on centipawn loss"""
        abs_diff = abs(eval_diff)
        if abs_diff <= 10:
            return "Best Move"
        elif abs_diff <= 25:
            return "Excellent"
        elif abs_diff <= 50:
            return "Good"
        elif abs_diff <= 100:
            return "Inaccuracy"
        elif abs_diff <= 300:
            return "Mistake"
        else:
            return "Blunder"

    def filter_good_moves(self, fen: str, threshold_cp: int = 50, tactical_safety_check: bool = True) -> List[Dict[str, Any]]:
        """
        Filters good moves for a given FEN using Stockfish analysis.
        Moves are considered 'good' if their evaluation is within a certain centipawn threshold
        of the best move, and optionally pass tactical safety checks.
        """
        cache_key = f"{fen}|{threshold_cp}|{tactical_safety_check}"
        if cache_key in self.good_moves_cache:
            self.good_moves_cache_hits += 1
            logger.info(f"🎯 Good Moves Cache HIT (hits: {self.good_moves_cache_hits}, misses: {self.good_moves_cache_misses})")
            return self.good_moves_cache[cache_key]

        if not self.engine:
            logger.warning("Stockfish engine not initialized, cannot filter good moves.")
            raise RuntimeError("Stockfish engine not initialized or available.")

        try:
            self._check_puzzle_engine_health()
            board = chess.Board(fen)
            legal_moves = list(board.legal_moves)
            if not legal_moves:
                return []

            good_moves_data = []
            best_eval_cp = None

            # Analyze all legal moves
            for move in legal_moves:
                board.push(move)
                try:
                    # Use a shallower depth for move analysis to keep it fast
                    info = self.engine.analyse(board, chess.engine.Limit(time=0.5, depth=8))
                    score = info.get("score").relative.score(mate_score=10000)
                    
                    if best_eval_cp is None or score > best_eval_cp:
                        best_eval_cp = score

                    good_moves_data.append({
                        "move": move.uci(),
                        "san": board.san(move),
                        "evaluation_cp": score,
                        "is_safe": True # Assume safe until proven otherwise
                    })
                except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
                    logger.error(f"Stockfish engine error analyzing move {move.uci()}: {ee}")
                    raise RuntimeError(f"Stockfish engine error during good moves analysis: {ee}")
                finally:
                    board.pop()

            if best_eval_cp is None:
                return []

            # Filter based on evaluation threshold
            filtered_moves = []
            for move_data in good_moves_data:
                # A move is good if its evaluation is within the threshold of the best move
                # For the current player, a higher score is better.
                # So, we check if the best_eval_cp is not significantly higher than the move's evaluation.
                if (best_eval_cp - move_data["evaluation_cp"]) <= threshold_cp:
                    filtered_moves.append(move_data)
            
            # Tactical safety checks: exclude moves that hang pieces or lead to immediate blunders
            if tactical_safety_check:
                safe_moves = []
                for move_data in filtered_moves:
                    move = chess.Move.from_uci(move_data["move"])
                    board.push(move)
                    try:
                        # Check for immediate blunders (e.g., hanging a piece for free)
                        # This is a simplified check. A more robust check would involve
                        # analyzing opponent's best response and comparing it to the current player's eval.
                        
                        # Get evaluation after the move (from opponent's perspective)
                        info_after_move = self.engine.analyse(board, chess.engine.Limit(time=0.5, depth=8))
                        score_after_move_cp = info_after_move.get("score").relative.score(mate_score=10000)
                        
                        # If the score after the move is significantly worse for the player who just moved,
                        # it's a blunder. We need to compare it to the best possible score for the *opponent*
                        # after the move.
                        
                        # A simpler heuristic: if the evaluation after the move is very negative for the player
                        # who just moved (meaning the opponent gained a lot), it's unsafe.
                        # The score_after_move_cp is from the perspective of the *new* side to move (the opponent).
                        # So, if score_after_move_cp is very positive, it means the opponent is winning a lot.
                        
                        # Let's define a threshold for what constitutes a blunder (e.g., losing 300+ cp)
                        # We need to convert score_after_move_cp to the original player's perspective
                        score_after_move_player_perspective = -score_after_move_cp
                        
                        # Compare this to the best possible score for the original player *before* the move
                        # (which is best_eval_cp).
                        # If the drop is significant, it's unsafe.
                        
                        # This is a simplified check for tactical safety.
                        # A more accurate check would involve comparing the evaluation of the position
                        # after the move to the evaluation of the best move in that position.
                        
                        # For now, we'll use a simple heuristic: if the move leads to a position where
                        # the opponent has a very strong advantage (e.g., > 300 cp), it's unsafe.
                        if score_after_move_cp > 300: # Opponent is up by more than 3 pawns
                            move_data["is_safe"] = False
                        
                        safe_moves.append(move_data)

                    except Exception as e:
                        logger.error(f"Error during safety check for move {move_data['move']}: {e}")
                        move_data["is_safe"] = False # Mark as unsafe if analysis fails
                        safe_moves.append(move_data)
                    finally:
                        board.pop()
                filtered_moves = safe_moves
            
            self.good_moves_cache[cache_key] = filtered_moves
            self.good_moves_cache_misses += 1
            logger.info(f"💾 Good Moves Cached (size: {len(self.good_moves_cache)})")
            return filtered_moves
        except Exception as e:
            logger.error(f"Error filtering good moves: {e}", exc_info=True)
            raise RuntimeError(f"Error filtering good moves: {e}")

    def get_tactical_hint(self, fen: str, difficulty: str = "medium") -> str:
        """Generate a tactical hint using Stockfish analysis"""
        analysis = self.get_engine_analysis(fen)
        
        if not analysis:
            return "Look for tactical opportunities in this position."
        
        # Generate hint based on analysis
        return self._generate_move_hint_from_analysis(analysis, difficulty)
    
    def _generate_move_hint_from_analysis(self, analysis: dict, difficulty: str) -> str:
        """Generate hint based on engine analysis"""
        move_type = analysis.get("move_type", "positional")
        evaluation = analysis.get("evaluation", "unclear")
        
        if move_type == "checkmate":
            return "Look for a forced checkmate sequence!"
        elif move_type == "check":
            return "Consider a checking move that puts pressure on the opponent."
        elif move_type == "capture":
            if "winning" in evaluation:
                return "There's a winning capture available - look for the most valuable target."
            else:
                return "Consider capturing moves that improve your position."
        elif move_type == "castling":
            return "King safety might be important here - consider castling."
        elif move_type == "promotion":
            return "Look for pawn promotion opportunities."
        else:
            if "mate" in evaluation:
                return "There's a forced mate sequence - look for the most forcing moves."
            elif "winning" in evaluation:
                return "There's a winning move here - look for the most active piece placement."
            elif "better" in evaluation:
                return "Find the move that gives you the best advantage."
            else:
                return "Look for the move that improves your position most."
    
    def _generate_move_hint(self, board: chess.Board, move: chess.Move, move_san: str, difficulty: str) -> str:
        """Generate contextual hints based on the move type"""
        piece = board.piece_at(move.from_square)
        target_piece = board.piece_at(move.to_square)
        
        # Check for different tactical patterns
        if target_piece:  # Capture
            if difficulty == "easy":
                return f"Look for a capture with your {piece.symbol().upper()}."
            else:
                return "Consider capturing moves that improve your position."
        
        if board.is_check():  # Check
            if difficulty == "easy":
                return "Look for a move that gives check."
            else:
                return "Consider forcing moves that put pressure on the opponent's king."
        
        # Check if it's a fork, pin, or skewer
        board.push(move)
        if board.is_check():
            board.pop()
            if difficulty == "easy":
                return f"Try moving your {piece.symbol().upper()} to create threats."
            else:
                return "Look for a move that creates multiple threats."
        board.pop()
        
        # General hints based on difficulty
        if difficulty == "easy":
            return f"Focus on your {piece.symbol().upper()} - it has a strong move."
        elif difficulty == "medium":
            return "Look for a tactical shot that improves your position significantly."
        else:
            return "Find the most forcing continuation in this position."

    def evaluate_move(self, puzzle_id: str, move_san: str, time_taken: float) -> MoveResult:
        """Evaluate if a move is correct for the given puzzle"""
        puzzle = next((p for p in self.puzzles if p.id == puzzle_id), None)
        if not puzzle:
            raise ValueError("Puzzle not found")
        
        board = chess.Board(puzzle.fen)
        
        try:
            # Parse the move
            move = board.parse_san(move_san)
            
            # Check if it's the correct move
            expected_move_san = puzzle.solution[0]
            expected_move = board.parse_san(expected_move_san)
            
            is_correct = move == expected_move
            
            if is_correct:
                # Move is correct, check if puzzle is complete
                is_complete = len(puzzle.solution) == 1
                
                return MoveResult(
                    is_correct=True,
                    is_complete=is_complete,
                    next_move=puzzle.solution[1] if len(puzzle.solution) > 1 else None,
                    score_change=10,
                    message="Excellent move!" if is_complete else "Good start!",
                    new_puzzle=None
                )
            else:
                # Move is incorrect
                return MoveResult(
                    is_correct=False,
                    is_complete=False,
                    score_change=-2,
                    message="That's not the best move. Try again!",
                    new_puzzle=None
                )
                
        except ValueError as e:
            return MoveResult(
                is_correct=False,
                is_complete=False,
                score_change=-1,
                message=f"Invalid move: {str(e)}",
                new_puzzle=None
            )
    
    def start_game(self, user_id: str, time_limit: int = 300) -> str:
        """Start a new Puzzle Rush game"""
        game_id = f"game_{datetime.now().strftime('%Y%m%d_%H%M%S')}_{user_id}"
        
        game_session = GameSession(
            game_id=game_id,
            user_id=user_id,
            start_time=datetime.now(),
            time_limit=time_limit
        )
        
        self.active_games[game_id] = game_session
        return game_id
    
    def end_game(self, game_id: str) -> Dict[str, Any]:
        """End game and return final results"""
        if game_id not in self.active_games:
            raise ValueError("Game not found")
        
        game = self.active_games[game_id]
        game.end_time = datetime.now()
        game.is_active = False
        
        results = {
            "game_id": game_id,
            "puzzles_solved": game.puzzles_solved,
            "final_score": game.current_score,
            "duration": (game.end_time - game.start_time).total_seconds()
        }
        
        # Clean up
        del self.active_games[game_id]
        
        return results
    
    def get_user_stats(self, user_id: str) -> Dict[str, Any]:
        """Get user statistics - placeholder for now"""
        return {
            "user_id": user_id,
            "total_puzzles": 0,
            "correct_puzzles": 0,
            "current_streak": 0,
            "best_streak": 0,
            "total_score": 0,
            "average_time": 0.0,
            "games_played": 0
        }
    
    def __del__(self):
        """Cleanup engine on destruction"""
        try:
            if hasattr(self, 'engine') and self.engine:
                self.engine.quit()
        except Exception as e:
            # Ignore errors during cleanup
            pass
