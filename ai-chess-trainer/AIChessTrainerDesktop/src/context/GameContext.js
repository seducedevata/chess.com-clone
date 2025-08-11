import { Chess } from 'chess.js';
import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { apiService } from '../services/api';

// Test chess.js import
console.log('Chess.js imported:', Chess);
const testGame = new Chess();
console.log('Test game created:', testGame.fen());

const GameContext = createContext();

const initialState = {
  game: new Chess(),
  currentPuzzle: null,
  score: 0,
  streak: 0,
  whiteTime: 300, // White's time in seconds
  blackTime: 300, // Black's time in seconds
  increment: 3, // Increment per move in seconds
  gameActive: false,
  loading: false,
  error: null,
  moveHistory: [],
  gameStateHistory: [],
  redoHistory: [],
  hint: null,
  hintCount: 0, // Track how many hints requested for current position
  positionHints: {}, // Track hints per position
  moveResult: null, // Store result of last move for feedback
  currentDifficulty: 'medium', // Track current difficulty level

  // Stockfish game state
  stockfishGame: null, // { game_id, fen, player_color, status, history: [], engine_depth, time_control }
  stockfishRedoHistory: [],
};

function gameReducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };

    case 'SET_ERROR':
      return { ...state, error: action.payload, loading: false };

    case 'SET_PUZZLE':
      console.log('Setting puzzle:', action.payload);
      if (!action.payload) {
        return {
          ...state,
          currentPuzzle: null,
          loading: false,
          hint: null,
        };
      }
      
      const newGame = new Chess(action.payload.fen);
      console.log('New game created with FEN:', action.payload.fen);
      console.log('New game board:', newGame.board());
      return {
        ...state,
        currentPuzzle: action.payload,
        game: newGame,
        loading: false,
        error: null,
        hint: null,
        gameStateHistory: [],
        redoHistory: [],
        moveHistory: [],
        moveResult: null, // Clear previous move feedback
      };

    case 'MAKE_MOVE':
      if (!state.game) {
        console.error('Cannot make move: game is null');
        return state;
      }
      
      try {
        const gameClone = new Chess(state.game.fen());
        const moveStr = action.payload;
        const from = moveStr.substring(0, 2);
        const to = moveStr.substring(2, 4);
        const promotion = moveStr.length > 4 ? moveStr.substring(4) : undefined;

        console.log(`🎯 Making move in reducer: ${from} → ${to}${promotion ? ' =' + promotion : ''}`);
        console.log(`📋 Current FEN: ${state.game.fen()}`);

        // Create move object
        const moveObj = { from, to };
        if (promotion) {
          moveObj.promotion = promotion;
        }

        // Try the move
        const move = gameClone.move(moveObj);
        if (move) {
          console.log(`✅ Move successful in reducer:`, move);
          const newGameStateHistory = [...state.gameStateHistory, state.game.fen()];

          // Add increment time to the player who just moved
          const playerWhoMoved = state.game.turn(); // This is the player who was about to move
          const newState = {
            ...state,
            game: gameClone,
            moveHistory: [...state.moveHistory, move],
            gameStateHistory: newGameStateHistory,
            redoHistory: [],
          };

          // Add increment time
          if (playerWhoMoved === 'w') {
            newState.whiteTime = state.whiteTime + state.increment;
          } else {
            newState.blackTime = state.blackTime + state.increment;
          }

          return newState;
        } else {
          console.error(`❌ Invalid move in reducer: ${moveStr} from FEN: ${state.game.fen()}`);
          console.error(`❌ Available moves:`, gameClone.moves());
          return state;
        }
      } catch (error) {
        console.error('❌ Error making move in reducer:', error);
        console.error('❌ Move string:', action.payload);
        console.error('❌ Game FEN:', state.game.fen());
        return state;
      }

    case 'UNDO_MOVE':
      if (state.gameStateHistory.length > 0 && state.game) {
        const previousFen = state.gameStateHistory[state.gameStateHistory.length - 1];
        const newGameStateHistory = state.gameStateHistory.slice(0, -1);
        const newRedoHistory = [...state.redoHistory, state.game.fen()];

        return {
          ...state,
          game: new Chess(previousFen),
          gameStateHistory: newGameStateHistory,
          redoHistory: newRedoHistory,
          moveHistory: state.moveHistory.slice(0, -1),
        };
      }
      return state;

    case 'REDO_MOVE':
      if (state.redoHistory.length > 0) {
        const nextFen = state.redoHistory[state.redoHistory.length - 1];
        const newRedoHistory = state.redoHistory.slice(0, -1);
        const newGameStateHistory = state.game ? [...state.gameStateHistory, state.game.fen()] : [];

        return {
          ...state,
          game: new Chess(nextFen),
          gameStateHistory: newGameStateHistory,
          redoHistory: newRedoHistory,
        };
      }
      return state;

    case 'UPDATE_SCORE':
      return {
        ...state,
        score: state.score + action.payload.points,
        streak: action.payload.correct ? state.streak + 1 : 0,
        moveResult: {
          correct: action.payload.correct,
          points: action.payload.points,
          ai_feedback: action.payload.ai_feedback,
          coaching_enabled: action.payload.coaching_enabled,
          best_move: action.payload.best_move,
          timestamp: Date.now()
        }
      };

    case 'TICK_TIMER':
      const currentPlayer = state.game?.turn();
      if (!state.gameActive || !currentPlayer) return state;
      
      if (currentPlayer === 'w') {
        const newWhiteTime = Math.max(0, state.whiteTime - 1);
        return {
          ...state,
          whiteTime: newWhiteTime,
          gameActive: newWhiteTime > 0 // End game if time runs out
        };
      } else {
        const newBlackTime = Math.max(0, state.blackTime - 1);
        return {
          ...state,
          blackTime: newBlackTime,
          gameActive: newBlackTime > 0 // End game if time runs out
        };
      }

    case 'ADD_INCREMENT':
      const player = action.payload.player;
      if (player === 'w') {
        return {
          ...state,
          whiteTime: state.whiteTime + state.increment
        };
      } else {
        return {
          ...state,
          blackTime: state.blackTime + state.increment
        };
      }

    case 'SET_TIME_CONTROL':
      return {
        ...state,
        whiteTime: action.payload.baseTime,
        blackTime: action.payload.baseTime,
        increment: action.payload.increment
      };

    case 'START_GAME':
      return {
        ...state,
        gameActive: true,
        score: 0,
        streak: 0,
        whiteTime: state.whiteTime,
        blackTime: state.blackTime,
        moveHistory: [],
        gameStateHistory: [],
        redoHistory: [],
        currentDifficulty: action.payload?.difficulty || 'medium',
      };

    case 'END_GAME':
      return { ...state, gameActive: false };

    case 'SET_HINT':
      const hintData = action.payload;
      const newPositionHints = {
        ...state.positionHints,
        [hintData.fen]: hintData.hintNumber
      };
      
      return { 
        ...state, 
        hint: hintData.hint,
        hintCount: hintData.hintNumber,
        positionHints: newPositionHints
      };

    case 'CLEAR_MOVE_RESULT':
      return { ...state, moveResult: null };

    case 'RESET_GAME':
      return {
        ...initialState,
        game: new Chess(),
      };

    case 'START_STOCKFISH_GAME':
      return { ...state, stockfishGame: action.payload, stockfishRedoHistory: [] };

    case 'UPDATE_STOCKFISH_GAME':
      // action.payload is the full updated game state from the backend
      return { ...state, stockfishGame: action.payload };

    case 'ADD_STOCKFISH_MOVE_TO_HISTORY':
      return {
        ...state,
        stockfishGame: {
          ...state.stockfishGame,
          history: [...(state.stockfishGame.history || []), action.payload]
        }
      };

    case 'UNDO_STOCKFISH_MOVE':
      if (state.stockfishGame && state.stockfishGame.history && state.stockfishGame.history.length > 0) {
        const lastMove = state.stockfishGame.history[state.stockfishGame.history.length - 1];
        const newHistory = state.stockfishGame.history.slice(0, -1);
        const previousFen = lastMove.fen_before_player_move; // Go back to the state before player's move

        return {
          ...state,
          stockfishGame: {
            ...state.stockfishGame,
            fen: previousFen,
            history: newHistory,
            status: 'active', // Game becomes active again after undo
          },
          stockfishRedoHistory: [lastMove, ...state.stockfishRedoHistory],
        };
      }
      return state;

    case 'REDO_STOCKFISH_MOVE':
      if (state.stockfishRedoHistory.length > 0) {
        const nextMove = state.stockfishRedoHistory[0];
        const newRedoHistory = state.stockfishRedoHistory.slice(1);
        const newHistory = [...(state.stockfishGame.history || []), nextMove];

        return {
          ...state,
          stockfishGame: {
            ...state.stockfishGame,
            fen: nextMove.fen_after_engine_move, // Redo to the state after engine's move
            history: newHistory,
            status: 'active', // Game becomes active again after redo
          },
          stockfishRedoHistory: newRedoHistory,
        };
      }
      return state;

    case 'END_STOCKFISH_GAME':
      return { ...state, stockfishGame: null };

    default:
      return state;
  }
}

// Function to analyze board position and generate accurate description
const analyzePosition = (fen) => {
  try {
    const game = new Chess(fen);
    const board = game.board();
    const turn = game.turn();
    const playerToMove = turn === 'w' ? 'White' : 'Black';
    
    // Count pieces
    let pieces = { w: {}, b: {} };
    board.forEach(row => {
      row.forEach(square => {
        if (square) {
          const color = square.color;
          const type = square.type;
          pieces[color][type] = (pieces[color][type] || 0) + 1;
        }
      });
    });
    
    // Check for common tactical patterns
    const moves = game.moves({ verbose: true });
    const checks = moves.filter(move => move.san.includes('+'));
    const captures = moves.filter(move => move.san.includes('x'));
    const castling = moves.filter(move => move.san.includes('O'));
    
    // Generate description based on position
    if (game.inCheck()) {
      return `${playerToMove} is in check! Find the best way to get out of check.`;
    } else if (checks.length > 0) {
      return `${playerToMove} to move. Look for a checking move that creates threats.`;
    } else if (captures.length > 5) {
      return `${playerToMove} to move. Multiple pieces are under attack - find the best capture.`;
    } else if (pieces.w.q === 0 || pieces.b.q === 0) {
      return `${playerToMove} to move. In this queenless endgame, find the winning move.`;
    } else if ((pieces.w.r || 0) + (pieces.w.n || 0) + (pieces.w.b || 0) < 3) {
      return `${playerToMove} to move. In this simplified position, find the key move.`;
    } else {
      return `${playerToMove} to move. Find the best move in this position.`;
    }
  } catch (error) {
    console.error('Error analyzing position:', error);
    return 'Find the best move in this position.';
  }
};

export const GameProvider = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  // Timer effect - ticks every second for the active player
  useEffect(() => {
    let interval;
    if (state.gameActive && (state.whiteTime > 0 && state.blackTime > 0)) {
      interval = setInterval(() => {
        dispatch({ type: 'TICK_TIMER' });
      }, 1000);
    } else if (state.whiteTime === 0 || state.blackTime === 0) {
      dispatch({ type: 'END_GAME' });
    }
    return () => clearInterval(interval);
  }, [state.gameActive, state.whiteTime, state.blackTime]);

  const loadPuzzle = async (difficulty = 'medium') => {
    console.log('Loading puzzle with difficulty:', difficulty);
    dispatch({ type: 'SET_LOADING', payload: true });
    try {
      const puzzle = await apiService.getPuzzle(difficulty);
      console.log('Puzzle loaded from API:', puzzle);
      
      // Fix description if it doesn't match the position
      const correctedPuzzle = {
        ...puzzle,
        description: analyzePosition(puzzle.fen)
      };
      
      console.log('🔧 Corrected puzzle description:', correctedPuzzle.description);
      dispatch({ type: 'SET_PUZZLE', payload: correctedPuzzle });
    } catch (error) {
      console.warn('⚠️ API unavailable, starting free play mode:', error.message);
      
      // HIGH-QUALITY tactical puzzles - short, clear, solvable
      const tacticalPuzzles = {
        easy: {
          // Simple back-rank mate
          fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
          description: 'White to move. Find mate in 1!',
          motif: 'Back rank mate',
          solution: ['Re8#']
        },
        medium: {
          // Classic smothered mate setup
          fen: '6rk/6pp/8/8/8/8/5PPP/4RNK1 w - - 0 1',
          description: 'White to move. Find the beautiful smothered mate in 2!',
          motif: 'Smothered mate',
          solution: ['Re8+', 'Rxe8', 'Nf7#']
        },
        hard: {
          // Queen sacrifice for mate
          fen: 'r3k2r/ppp2ppp/2n1bn2/2bpp3/2B1P3/2NP1N2/PPP1QPPP/R1B1K2R w KQkq - 0 8',
          description: 'White to move. Find the queen sacrifice that forces mate!',
          motif: 'Queen sacrifice',
          solution: ['Qxe5+', 'Nxe5', 'Bxf7#']
        }
      };

      const puzzle = tacticalPuzzles[difficulty] || tacticalPuzzles.medium;
      
      // Generate accurate description based on the actual position
      const accurateDescription = analyzePosition(puzzle.fen);
      
      const defaultPuzzle = {
        id: `offline-${difficulty}`,
        fen: puzzle.fen,
        difficulty: difficulty,
        description: accurateDescription,
        motif: puzzle.motif,
        solution: puzzle.solution,
        rating: difficulty === 'easy' ? 800 : difficulty === 'medium' ? 1200 : 1600,
        offline: true
      };
      
      console.log('🎮 Starting offline mode with default position');
      dispatch({ type: 'SET_PUZZLE', payload: defaultPuzzle });
    }
  };

  const makeMove = async (move) => {
    if (!state.game) {
      console.error('Cannot make move: game not loaded');
      return { correct: false, error: 'Game not ready' };
    }

    try {
      console.log(`🎯 Making move: ${move}`);
      
      // First, make the move locally
      dispatch({ type: 'MAKE_MOVE', payload: move });
      
      // For offline/free play mode, just return success
      if (state.currentPuzzle?.offline || !state.currentPuzzle) {
        console.log('🎮 Free play mode - move accepted');
        return { 
          correct: true, 
          score: 0, 
          feedback: 'Move made in free play mode',
          freePlay: true 
        };
      }

      // If we have a puzzle and backend is available, validate with API
      try {
        const moveData = {
          puzzle_id: state.currentPuzzle.id,
          move: move,
          time_taken: 300 - state.timeRemaining,
          user_id: 'player1',
          current_fen: state.game.fen(),
        };

        const result = await apiService.submitMove(moveData);
        
        console.log('🎯 API Move result:', result);
        console.log(result.correct ? '✅ Correct move!' : '❌ Incorrect move!');

        dispatch({
          type: 'UPDATE_SCORE',
          payload: {
            points: result.score || (result.correct ? 10 : -2),
            correct: result.correct,
            ai_feedback: result.ai_feedback || result.feedback,
            coaching_enabled: result.coaching_enabled || false,
            best_move: result.best_move,
          },
        });

        // Load next puzzle if correct
        if (result.correct) {
          console.log('🎉 Puzzle solved! Loading next puzzle...');
          setTimeout(() => {
            loadPuzzle(state.currentPuzzle?.difficulty || 'medium');
          }, 2000);
        }

        return result;
      } catch (apiError) {
        console.warn('⚠️ API unavailable, move made locally only:', apiError.message);
        // Return a default result for offline play
        return { 
          correct: true, 
          score: 1, 
          feedback: 'Move made (offline mode)',
          offline: true 
        };
      }
    } catch (error) {
      console.error('❌ Error making move:', error);
      dispatch({ type: 'SET_ERROR', payload: error.message });
      return { correct: false, error: error.message };
    }
  };

  const getHint = async () => {
    if (!state.currentPuzzle || !state.game) {
      return;
    }

    try {
      const currentFen = state.game.fen();
      
      // Get hint count for this position
      const positionHintCount = state.positionHints[currentFen] || 0;
      const nextHintNumber = positionHintCount + 1;
      
      console.log(`🤔 Requesting hint #${nextHintNumber} for position: ${currentFen.substring(0, 30)}...`);
      
      const response = await apiService.getHint(
        currentFen,
        state.currentPuzzle.difficulty,
        nextHintNumber
      );
      
      // Log cache performance
      if (response.cache_stats) {
        console.log(`📊 Cache stats - Hits: ${response.cache_stats.cache_hits}, Misses: ${response.cache_stats.cache_misses}, Hit rate: ${response.cache_stats.hit_rate}%`);
      }
      
      if (response.cached_analysis) {
        console.log('⚡ Used cached Stockfish analysis - no redundant computation!');
      }
      
      console.log('💡 Hint response:', response);
      console.log('💬 Hint text:', response.hint);
      
      dispatch({ 
        type: 'SET_HINT', 
        payload: {
          hint: response.hint,
          hintNumber: nextHintNumber,
          fen: currentFen,
          cached: response.cached_analysis
        }
      });
      
    } catch (error) {
      console.error('Error getting hint:', error);
      dispatch({ type: 'SET_ERROR', payload: 'Failed to get hint' });
    }
  };

  const getOpponentMove = async () => {
    if (!state.game) {
      console.error('❌ No game state for opponent move');
      return null;
    }

    console.log('🤖 Getting opponent move for FEN:', state.game.fen());
    
    // Get all legal moves for the current position
    const moves = state.game.moves();
    console.log('📋 Available moves for opponent:', moves);
    
    if (moves.length === 0) {
      console.log('🏁 No legal moves - game over');
      return null;
    }

    try {
      // Try API first (if backend is running)
      if (state.currentPuzzle && !state.currentPuzzle.offline) {
        console.log('🌐 Trying API for opponent move...');
        const response = await apiService.getOpponentMove(
          state.game.fen(),
          state.currentPuzzle.difficulty
        );
        
        if (response && response.move) {
          console.log('✅ Got move from API:', response.move);
          dispatch({ type: 'MAKE_MOVE', payload: response.move });
          return response;
        }
      }
    } catch (error) {
      console.warn('⚠️ API failed for opponent move:', error.message);
    }
    
    // Fallback: Simple AI - pick a random legal move
    console.log('🎲 Using fallback random move');
    const randomMove = moves[Math.floor(Math.random() * moves.length)];
    console.log('🤖 Opponent plays:', randomMove);
    
    dispatch({ type: 'MAKE_MOVE', payload: randomMove });
    return { move: randomMove, offline: true };
  };

  const actions = {
    loadPuzzle,
    makeMove,
    getHint,
    getOpponentMove,
    
    undoMove() {
      dispatch({ type: 'UNDO_MOVE' });
    },

    redoMove() {
      dispatch({ type: 'REDO_MOVE' });
    },

    canUndo() {
      return state.gameStateHistory.length > 0;
    },

    canRedo() {
      return state.redoHistory.length > 0;
    },

    startGame(difficulty = 'medium') {
      console.log(`🎮 Starting ${difficulty} difficulty game...`);
      dispatch({ type: 'RESET_GAME' });
      dispatch({ type: 'START_GAME', payload: { difficulty } });
      setTimeout(() => {
        console.log(`🎯 Loading ${difficulty} puzzle...`);
        loadPuzzle(difficulty);
      }, 100);
    },

    endGame() {
      dispatch({ type: 'END_GAME' });
    },

    resetGame() {
      dispatch({ type: 'RESET_GAME' });
    },

    async refreshPuzzle(difficulty = 'medium') {
      await loadPuzzle(difficulty);
    },

    async nextPuzzle(difficulty) {
      const targetDifficulty = difficulty || state.currentDifficulty || 'medium';
      console.log(`⏭️ Loading next ${targetDifficulty} puzzle...`);
      await loadPuzzle(targetDifficulty);
    },

    clearMoveResult() {
      dispatch({ type: 'CLEAR_MOVE_RESULT' });
    },

    setTimeControl(baseTime, increment) {
      console.log(`⏱️ Setting time control: ${baseTime/60}+${increment}`);
      dispatch({ 
        type: 'SET_TIME_CONTROL', 
        payload: { baseTime, increment } 
      });
    },

    async startStockfishGame(playerColor, engineDepth) {
      try {
        console.log(`🎮 GameContext: Starting Stockfish game as ${playerColor} with depth ${engineDepth}`);
        const response = await apiService.startStockfishGame(playerColor, engineDepth);
        console.log('✅ GameContext: Stockfish game started successfully:', response);
        dispatch({ type: 'START_STOCKFISH_GAME', payload: response });
        return response;
      } catch (error) {
        console.error('❌ GameContext: Error starting Stockfish game:', error);
        dispatch({ type: 'SET_ERROR', payload: 'Failed to start Stockfish game' });
        throw error; // Re-throw so the UI can handle it
      }
    },

    async makeStockfishMove(gameId, moveUci) {
      try {
        const fenBeforePlayerMove = state.stockfishGame.fen;
        const response = await apiService.makeStockfishMove(gameId, moveUci);
        
        // Record the move in history
        dispatch({
          type: 'ADD_STOCKFISH_MOVE_TO_HISTORY',
          payload: {
            fen_before_player_move: fenBeforePlayerMove,
            player_move_uci: moveUci,
            fen_before_engine_move: response.fen_before_engine_move, // Add this line
            engine_move_uci: response.engine_move,
          },
        });

        dispatch({ type: 'UPDATE_STOCKFISH_GAME', payload: response });

        // Check for game over conditions after the move
        if (response.status !== 'active') {
          // Display game over message or handle end game logic
          console.log(`Game Over: ${response.status} - ${response.reason}`);
          // You might want to dispatch an action to show a modal or navigate
        }

      } catch (error) {
        console.error('Error making Stockfish move:', error);
        dispatch({ type: 'SET_ERROR', payload: 'Failed to make move' });
      }
    },

    undoStockfishMove() {
      dispatch({ type: 'UNDO_STOCKFISH_MOVE' });
    },

    redoStockfishMove() {
      dispatch({ type: 'REDO_STOCKFISH_MOVE' });
    },

    endStockfishGame() {
      dispatch({ type: 'END_STOCKFISH_GAME' });
    },
  };

  return (
    <GameContext.Provider value={{ state, actions }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within a GameProvider');
  }
  return context;
};
