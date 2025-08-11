from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
import chess
import chess.engine
import json
import os
from datetime import datetime
import logging
import sys

from .models import (
    Puzzle, 
    MoveSubmission, 
    HintRequest, 
    GameStats, 
    StockfishGameRequest, 
    StockfishMoveRequest, 
    MoveAnalysisRequest, 
    GoodMovesRequest, 
    StockfishGameResponse,
    PositionAnalysisRequest,
    MoveExplanationRequest,
    SuggestAlternativesRequest,
    AskAIRequest,
    OverridePositionRequest
)
from .puzzle_manager import PuzzleManager, StockfishGameManager, ChessAnalyzer
from .llm_client import LLMClient
from .settings import settings_manager

# Enhanced logging configuration
log_level = os.getenv('LOG_LEVEL', 'INFO').upper()
logging.basicConfig(
    level=getattr(logging, log_level),
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.StreamHandler(sys.stdout),
        logging.FileHandler('chess_trainer.log', encoding='utf-8')
    ]
)
logger = logging.getLogger(__name__)
logger.info(f"Starting Chess Trainer API with log level: {log_level}")

# Initialize services globally
puzzle_manager = None
stockfish_game_manager = None
llm_client = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    global puzzle_manager, stockfish_game_manager, llm_client
    logger.info("Starting up application...")
    
    puzzle_manager = PuzzleManager()
    stockfish_game_manager = StockfishGameManager(puzzle_manager.stockfish_path)
    llm_client = LLMClient()
    
    yield
    
    # Shutdown
    logger.info("Shutting down application...")
    if stockfish_game_manager:
        stockfish_game_manager.close_engine()
    if puzzle_manager:
        puzzle_manager.close_engine()

app = FastAPI(
    title="AI Chess Trainer API",
    description="Interactive chess puzzle trainer with AI hints",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000", 
        "http://127.0.0.1:3000",
        "http://localhost:8083",
        "http://127.0.0.1:8083",
        "http://localhost:8081",
        "http://127.0.0.1:8081",
        "*"  # Allow all origins for React Native Windows
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Request logging middleware
@app.middleware("http")
async def log_requests(request, call_next):
    start_time = datetime.now()
    logger.info(f"🔵 REQUEST: {request.method} {request.url}")
    
    response = await call_next(request)
    
    process_time = (datetime.now() - start_time).total_seconds()
    logger.info(f"🟢 RESPONSE: {request.method} {request.url} - Status: {response.status_code} - Time: {process_time:.3f}s")
    
    return response

# Services are now initialized in lifespan handler

@app.get("/")
async def root():
    return {"message": "AI Chess Trainer API is running"}

@app.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.now().isoformat()}

@app.get("/stockfish_game/health")
async def stockfish_health_check():
    """Check the health and responsiveness of the Stockfish engine"""
    try:
        status = stockfish_game_manager.check_engine_health()
        return {"status": "healthy", "engine_status": status, "timestamp": datetime.now().isoformat()}
    except Exception as e:
        logger.error(f"Stockfish health check failed: {str(e)}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Stockfish engine unhealthy: {str(e)}")

@app.get("/get_puzzle", response_model=Puzzle)
async def get_puzzle(difficulty: str = "medium"):
    """Get a new chess puzzle based on difficulty level"""
    try:
        logger.info(f"🎯 Requesting puzzle with difficulty: {difficulty}")
        puzzle = puzzle_manager.get_random_puzzle(difficulty)
        
        # Generate engaging question using LLM
        try:
            logger.debug(f"🤖 Generating LLM question for puzzle {puzzle.id}")
            puzzle.description = await llm_client.generate_puzzle_question(
                puzzle.fen, 
                difficulty, 
                puzzle.themes
            )
            logger.info(f"✅ Generated question: {puzzle.description}")
        except Exception as e:
            logger.warning(f"❌ Failed to generate LLM question: {e}")
            # Keep original description as fallback
        
        logger.info(f"🎉 Successfully generated puzzle: {puzzle.id} - {puzzle.description}")
        return puzzle
    except Exception as e:
        logger.error(f"❌ Error getting puzzle: {str(e)}", exc_info=True)
        # Try to return an emergency puzzle instead of failing
        try:
            logger.info("🚨 Attempting to return emergency puzzle")
            emergency_puzzle = puzzle_manager._create_emergency_puzzle(difficulty)
            logger.info(f"🆘 Returning emergency puzzle: {emergency_puzzle.id}")
            return emergency_puzzle
        except Exception as emergency_error:
            logger.error(f"💥 Even emergency puzzle failed: {emergency_error}", exc_info=True)
            raise HTTPException(status_code=500, detail=f"Error fetching puzzle: {str(e)}")

@app.post("/stockfish_game/start")
async def start_stockfish_game(game_request: StockfishGameRequest):
    """Start a new game against Stockfish"""
    try:
        logger.info(f"Starting new Stockfish game with settings: {game_request.model_dump()}")
        game_data = await stockfish_game_manager.start_game(
            game_request.player_color,
            game_request.engine_depth,
            game_request.time_control
        )
        return StockfishGameResponse(**game_data)
    except ValueError as ve:
        logger.error(f"Validation error starting Stockfish game: {ve}", exc_info=True)
        raise HTTPException(status_code=400, detail=str(ve))
    except RuntimeError as re:
        logger.error(f"Runtime error starting Stockfish game: {re}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Service unavailable: {re}")
    except Exception as e:
        logger.error(f"Error starting Stockfish game: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Could not start new game")

@app.post("/stockfish_game/move")
async def make_stockfish_move(move_request: StockfishMoveRequest):
    """Make a move in a Stockfish game"""
    try:
        logger.info(f"Received move for game {move_request.game_id}: {move_request.move}")
        result = stockfish_game_manager.make_move(move_request.game_id, move_request.move)
        return result
    except ValueError as ve:
        logger.error(f"Validation error making move: {ve}", exc_info=True)
        raise HTTPException(status_code=400, detail=str(ve))
    except RuntimeError as re:
        logger.error(f"Runtime error making move: {re}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Service unavailable: {re}")
    except Exception as e:
        logger.error(f"Error making move in Stockfish game: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error processing move")

@app.get("/stockfish_game/evaluation")
async def get_stockfish_evaluation(fen: str, depth: int = 15):
    """Get real-time evaluation of a position"""
    try:
        logger.info(f"Evaluating FEN: {fen}")
        evaluation = stockfish_game_manager.get_evaluation(fen, depth)
        return evaluation
    except RuntimeError as re:
        logger.error(f"Runtime error getting evaluation: {re}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Service unavailable: {re}")
    except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
        logger.error(f"Stockfish engine error getting evaluation: {ee}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Stockfish engine error: {ee}. Please try again.")
    except Exception as e:
        logger.error(f"Error getting evaluation: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error getting evaluation")

@app.post("/stockfish_game/analyze_move")
async def analyze_move(analysis_request: MoveAnalysisRequest):
    """Analyze a move and classify its quality"""
    try:
        logger.info(f"Analyzing move: {analysis_request.move} for FEN: {analysis_request.fen}")
        analysis = puzzle_manager.get_engine_analysis(analysis_request.fen, player_move_uci=analysis_request.move)
        
        if not analysis:
            raise HTTPException(status_code=500, detail="Could not get engine analysis for move")

        # Get comprehensive analysis from ChessAnalyzer
        comprehensive_analysis = None
        if puzzle_manager.chess_analyzer:
            try:
                comprehensive_analysis = puzzle_manager.chess_analyzer.analyze_position(analysis_request.fen, settings_manager.get_engine_depth())
            except Exception as analyzer_e:
                logger.warning(f"ChessAnalyzer failed: {analyzer_e}")
                comprehensive_analysis = None

        # Generate LLM explanation for the move
        llm_explanation = None
        if settings_manager.settings.game.enable_ai_analysis:
            try:
                llm_explanation = await llm_client.explain_move(
                    analysis_request.fen,
                    analysis_request.move,
                    comprehensive_analysis # Pass comprehensive analysis as context
                )
            except Exception as llm_e:
                logger.warning(f"Failed to generate LLM explanation: {llm_e}")
                llm_explanation = "Could not generate AI explanation."

        return {
            "quality": analysis.get("move_quality", "unknown"),
            "centipawn_loss": analysis.get("centipawn_loss"),
            "analysis": analysis, # Keep original analysis for raw data
            "comprehensive_analysis": comprehensive_analysis,
            "llm_explanation": llm_explanation
        }
    except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
        logger.error(f"Stockfish engine error analyzing move: {ee}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Stockfish engine error: {ee}. Please try again.")
    except Exception as e:
        logger.error(f"Error analyzing move: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error analyzing move")

@app.post("/stockfish_game/good_moves")
async def get_good_moves(good_moves_request: GoodMovesRequest):
    """Get a list of reasonable moves for a position"""
    try:
        logger.info(f"Getting good moves for FEN: {good_moves_request.fen}")
        good_moves = puzzle_manager.filter_good_moves(good_moves_request.fen)
        return {"good_moves": good_moves}
    except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
        logger.error(f"Stockfish engine error getting good moves: {ee}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Stockfish engine error: {ee}. Please try again.")
    except Exception as e:
        logger.error(f"Error getting good moves: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error getting good moves")

@app.post("/submit_move")
async def submit_move(move_data: MoveSubmission):
    """Submit a move for evaluation with AI coaching feedback"""
    try:
        # Get current position FEN from the move data context if available
        current_fen = getattr(move_data, 'current_fen', None)
        
        # Evaluate the move
        result = puzzle_manager.evaluate_move(
            move_data.puzzle_id,
            move_data.move,
            move_data.time_taken,
            current_fen
        )
        
        # Generate AI coaching feedback
        if current_fen and result.get('best_move'):
            try:
                # Get engine analysis for context
                engine_analysis = puzzle_manager.get_engine_analysis(current_fen)
                
                # Generate personalized coaching feedback
                ai_feedback = await llm_client.generate_move_feedback(
                    current_fen,
                    result['player_move'],
                    result['correct'],
                    result['best_move'],
                    engine_analysis,
                    'medium'  # TODO: Get difficulty from puzzle
                )
                
                result['ai_feedback'] = ai_feedback
                result['coaching_enabled'] = True
                
                logger.info(f"🎓 Generated coaching feedback for move {result['player_move']}: {ai_feedback[:50]}...")
                
            except Exception as e:
                logger.error(f"Error generating AI feedback: {e}")
                result['ai_feedback'] = result['feedback']  # Fallback to basic feedback
                result['coaching_enabled'] = False
        else:
            result['ai_feedback'] = result['feedback']
            result['coaching_enabled'] = False
        
        return result
        
    except Exception as e:
        logger.error(f"Error evaluating move: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/get_opponent_move")
async def get_opponent_move(request: dict):
    """Get Stockfish's best move as opponent response"""
    try:
        fen = request.get("fen")
        difficulty = request.get("difficulty", "medium")
        
        if not fen:
            raise HTTPException(status_code=400, detail="FEN string required")
        
        logger.info(f"🤖 Getting opponent move for FEN: {fen[:30]}...")
        
        # Get Stockfish analysis
        engine_analysis = puzzle_manager.get_engine_analysis(fen)
        
        if not engine_analysis or 'best_move' not in engine_analysis:
            raise HTTPException(status_code=500, detail="Could not analyze position")
        
        best_move = engine_analysis['best_move']
        logger.info(f"🎯 Stockfish recommends: {best_move}")
        
        return {
            "move": best_move,
            "evaluation": engine_analysis.get('evaluation'),
            "depth": engine_analysis.get('depth'),
            "source": "stockfish"
        }
        
    except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
        logger.error(f"Stockfish engine error getting opponent move: {ee}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Stockfish engine error: {ee}. Please try again.")
    except Exception as e:
        logger.error(f"❌ Error getting opponent move: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error getting opponent move: {str(e)}")

@app.post("/get_hint")
async def get_hint(hint_request: HintRequest):
    """Get hybrid AI + Stockfish hint for current position"""
    try:
        # Extract hint number from context (default to 1)
        hint_number = hint_request.context.get('hint_number', 1) if hint_request.context else 1
        
        # Get Stockfish analysis first (cached automatically)
        engine_analysis = puzzle_manager.get_engine_analysis(hint_request.fen)
        
        # Generate hint using LLM with engine analysis
        hint = await llm_client.generate_hint(
            hint_request.fen,
            hint_request.difficulty,
            engine_analysis,
            hint_number
        )
        
        # Get cache stats for debugging
        cache_stats = puzzle_manager.get_cache_stats()
        
        return {
            "hint": hint,
            "analysis": engine_analysis,
            "source": "hybrid_llm_engine",
            "hint_number": hint_number,
            "cache_stats": cache_stats,
            "cached_analysis": engine_analysis.get('cached', False) if engine_analysis else False
        }
    except (chess.engine.EngineError, chess.engine.EngineTerminatedError) as ee:
        logger.error(f"Stockfish engine error generating hint: {ee}", exc_info=True)
        raise HTTPException(status_code=503, detail=f"Stockfish engine error: {ee}. Please try again.")
    except Exception as e:
        logger.error(f"Error generating hint: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating hint")

@app.post("/stockfish_game/analyze_position")
async def analyze_position(request: PositionAnalysisRequest):
    """Get comprehensive AI analysis for a given position"""
    try:
        logger.info(f"Analyzing position: {request.fen}")
        if not puzzle_manager.chess_analyzer:
            raise HTTPException(status_code=503, detail="ChessAnalyzer not available")
        analysis = puzzle_manager.chess_analyzer.analyze_position(request.fen, request.depth)
        return analysis
    except Exception as e:
        logger.error(f"Error analyzing position: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error analyzing position")

@app.post("/stockfish_game/explain_move")
async def explain_move(request: MoveExplanationRequest):
    """Get AI explanation for a specific move"""
    try:
        logger.info(f"Explaining move {request.move_uci} in position {request.fen}")
        explanation = await llm_client.explain_move(request.fen, request.move_uci, request.analysis_context)
        return {"explanation": explanation}
    except Exception as e:
        logger.error(f"Error explaining move: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error explaining move")

@app.get("/stockfish_game/position_themes")
async def get_position_themes(fen: str):
    """Get strategic and tactical themes for a position"""
    try:
        logger.info(f"Getting position themes for {fen}")
        if not puzzle_manager.chess_analyzer:
            raise HTTPException(status_code=503, detail="ChessAnalyzer not available")
        themes = puzzle_manager.chess_analyzer.get_position_themes(fen)
        return {"themes": themes}
    except Exception as e:
        logger.error(f"Error getting position themes: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error getting position themes")

@app.post("/stockfish_game/suggest_alternatives")
async def suggest_alternatives(request: SuggestAlternativesRequest):
    """Get AI-suggested alternative moves with reasoning"""
    try:
        logger.info(f"Suggesting alternatives for {request.move_uci} in {request.fen}")
        alternatives = await llm_client.suggest_alternatives(request.fen, request.move_uci, request.analysis_context)
        return {"alternatives": alternatives}
    except Exception as e:
        logger.error(f"Error suggesting alternatives: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error suggesting alternatives")

@app.post("/stockfish_game/ask_ai")
async def ask_ai(request: AskAIRequest):
    """Ask AI a question about a specific position"""
    try:
        logger.info(f"Asking AI about {request.fen}: {request.question}")
        answer = await llm_client.ask_ai_about_position(request.fen, request.question, request.analysis_context)
        return {"answer": answer}
    except Exception as e:
        logger.error(f"Error asking AI: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error asking AI")

@app.post("/stockfish_game/override_position")
async def override_stockfish_position(request: OverridePositionRequest):
    """Override the current Stockfish game position with a provided FEN (used after local undo)."""
    try:
        logger.info(f"Overriding position for game {request.game_id} -> {request.fen}")
        result = stockfish_game_manager.override_position(request.game_id, request.fen)
        return result
    except ValueError as ve:
        logger.error(f"Validation error overriding position: {ve}", exc_info=True)
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.error(f"Error overriding position: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail="Error overriding position")

@app.post("/get_tactical_hint")
async def get_tactical_hint(hint_request: HintRequest):
    """Get Stockfish-powered tactical hint"""
    try:
        hint = puzzle_manager.get_tactical_hint(
            hint_request.fen,
            hint_request.difficulty
        )
        return {"hint": hint}
    except Exception as e:
        logger.error(f"Error generating tactical hint: {str(e)}")
        raise HTTPException(status_code=500, detail="Error generating tactical hint")

@app.post("/evaluate_position")
async def evaluate_position(request: dict):
    """Get Stockfish evaluation of a position"""
    try:
        fen = request.get("fen")
        depth = request.get("depth", 15)
        
        if not fen:
            raise HTTPException(status_code=400, detail="FEN string required")
        
        evaluation = puzzle_manager.get_position_evaluation(fen, depth)
        return evaluation
    except Exception as e:
        logger.error(f"Error evaluating position: {str(e)}")
        raise HTTPException(status_code=500, detail="Error evaluating position")

@app.get("/stats/{user_id}")
async def get_user_stats(user_id: str):
    """Get user statistics"""
    try:
        stats = puzzle_manager.get_user_stats(user_id)
        return stats
    except Exception as e:
        logger.error(f"Error getting stats: {str(e)}")
        raise HTTPException(status_code=404, detail="User not found")

@app.post("/start_game")
async def start_game(user_id: str, time_limit: int = 300):
    """Start a new Puzzle Rush game"""
    try:
        game_id = puzzle_manager.start_game(user_id, time_limit)
        return {"game_id": game_id}
    except Exception as e:
        logger.error(f"Error starting game: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/end_game")
async def end_game(game_id: str):
    """End current game and save results"""
    try:
        results = puzzle_manager.end_game(game_id)
        return results
    except Exception as e:
        logger.error(f"Error ending game: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/models")
async def get_available_models():
    """Get available LLM models"""
    try:
        # Try to get live models from Ollama first
        ollama_models = await llm_client.get_ollama_models()
        
        return {
            "current_model": llm_client.model_name,
            "available_models": ollama_models,
            "default_models": llm_client.available_models  # Fallback list
        }
    except Exception as e:
        logger.error(f"Error getting models: {str(e)}")
        # Return fallback models if Ollama is not available
        return {
            "current_model": llm_client.model_name,
            "available_models": llm_client.available_models,
            "default_models": llm_client.available_models,
            "error": "Could not connect to Ollama"
        }

@app.post("/set_model")
async def set_model(request: dict):
    """Set the active LLM model"""
    try:
        model_name = request.get("model_name")
        if not model_name:
            raise HTTPException(status_code=400, detail="model_name required")
        
        success = llm_client.set_model(model_name)
        if success:
            return {"message": f"Model set to {model_name}", "current_model": llm_client.model_name}
        else:
            raise HTTPException(status_code=400, detail="Invalid model name")
    except Exception as e:
        logger.error(f"Error setting model: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/model_status")
async def get_model_status():
    """Get current model status and test connection"""
    try:
        connection_result = await llm_client.test_connection()
        return connection_result
    except Exception as e:
        logger.error(f"Error checking model status: {str(e)}")
        return {
            "current_model": llm_client.model_name,
            "api_base": llm_client.api_base,
            "connected": False,
            "error": str(e)
        }

@app.get("/settings")
async def get_settings():
    """Get current application settings"""
    return {
        "engine": settings_manager.get_engine_settings(),
        "game": settings_manager.settings.game.model_dump()
    }

@app.post("/settings/engine/depth")
async def set_engine_depth(request: dict):
    """Set Stockfish analysis depth"""
    try:
        depth = request.get("depth")
        if not depth or not isinstance(depth, int):
            raise HTTPException(status_code=400, detail="Invalid depth value")
        
        if not (1 <= depth <= 30):
            raise HTTPException(status_code=400, detail="Depth must be between 1 and 30")
        
        settings_manager.set_engine_depth(depth)
        
        return {
            "message": f"Engine depth set to {depth}",
            "current_settings": settings_manager.get_engine_settings()
        }
    except Exception as e:
        logger.error(f"Error setting engine depth: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.post("/settings/engine")
async def update_engine_settings(request: dict):
    """Update engine settings"""
    try:
        valid_keys = ["depth", "time_limit", "threads", "hash_size"]
        updates = {k: v for k, v in request.items() if k in valid_keys}
        
        if not updates:
            raise HTTPException(status_code=400, detail="No valid settings provided")
        
        # Validate depth if provided
        if "depth" in updates and not (1 <= updates["depth"] <= 30):
            raise HTTPException(status_code=400, detail="Depth must be between 1 and 30")
        
        settings_manager.update_engine_settings(**updates)
        
        return {
            "message": "Engine settings updated",
            "current_settings": settings_manager.get_engine_settings()
        }
    except Exception as e:
        logger.error(f"Error updating engine settings: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/cache/stats")
async def get_cache_stats():
    """Get analysis cache statistics"""
    return {
        "engine_cache": puzzle_manager.get_cache_stats(),
        "hint_cache_size": len(llm_client.hint_cache),
        "hint_variations": len(llm_client.hint_variations)
    }

@app.post("/cache/clear")
async def clear_cache():
    """Clear all caches"""
    try:
        puzzle_manager.clear_cache()
        llm_client.hint_cache.clear()
        llm_client.hint_variations.clear()
        
        return {
            "message": "All caches cleared successfully",
            "engine_cache_cleared": True,
            "hint_cache_cleared": True
        }
    except Exception as e:
        logger.error(f"Error clearing cache: {str(e)}")
        raise HTTPException(status_code=500, detail="Error clearing cache")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8081)
