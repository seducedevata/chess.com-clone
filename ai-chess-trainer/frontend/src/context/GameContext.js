import { createContext, useContext, useReducer } from 'react';
import { api } from '../services/api';

const GameContext = createContext();

const initialState = {
  userId: 'player1',
  currentGame: null,
  stockfishGame: null,
  gameHistory: [],
  totalScore: 0,
  bestStreak: 0,
  settings: {
    difficulty: 'medium',
    timeLimit: 300,
    soundEnabled: true,
    animationsEnabled: true
  }
};

function gameReducer(state, action) {
  switch (action.type) {
    case 'START_GAME':
      return {
        ...state,
        currentGame: {
          id: action.payload.gameId,
          startTime: new Date(),
          puzzlesSolved: 0,
          currentStreak: 0,
          score: 0
        }
      };

    case 'START_STOCKFISH_GAME':
      return {
        ...state,
        stockfishGame: action.payload
      };

    case 'UPDATE_STOCKFISH_GAME':
      return {
        ...state,
        stockfishGame: { ...state.stockfishGame, ...action.payload }
      };

    case 'END_STOCKFISH_GAME':
      return {
        ...state,
        stockfishGame: null
      };

    case 'END_GAME':
      return {
        ...state,
        gameHistory: [...state.gameHistory, { ...state.currentGame, ...action.payload }],
        currentGame: null,
        totalScore: state.totalScore + action.payload.score,
        bestStreak: Math.max(state.bestStreak, action.payload.bestStreak)
      };

    case 'UPDATE_SCORE':
      return {
        ...state,
        currentGame: {
          ...state.currentGame,
          score: state.currentGame.score + action.payload.score,
          currentStreak: action.payload.streak
        }
      };

    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.payload }
      };

    case 'RESET_GAME':
      return initialState;

    default:
      return state;
  }
}

export const GameProvider = ({ children }) => {
  const [state, dispatch] = useReducer(gameReducer, initialState);

  const startGame = (gameId) => {
    dispatch({ type: 'START_GAME', payload: { gameId } });
  };

  const endGame = (results) => {
    dispatch({ type: 'END_GAME', payload: results });
  };

  const updateScore = (score, streak) => {
    dispatch({ type: 'UPDATE_SCORE', payload: { score, streak } });
  };

  const updateSettings = (settings) => {
    dispatch({ type: 'UPDATE_SETTINGS', payload: settings });
  };

  const resetGame = () => {
    dispatch({ type: 'RESET_GAME' });
  };

  // Stockfish game actions
  const startStockfishGame = async (color, depth = 15) => {
    try {
      console.log('🎮 Starting Stockfish game via API...');
      const response = await api.startStockfishGame?.(color, depth);
      if (!response || !response.game_id) {
        throw new Error('Invalid response from API');
      }
      dispatch({ type: 'START_STOCKFISH_GAME', payload: response });
      return response;
    } catch (error) {
      console.error('❌ Failed to start Stockfish game:', error);
      throw error;
    }
  };

  const makeStockfishMove = async (gameId, move) => {
    try {
      console.log('🎯 Making Stockfish move via API:', move, 'Game ID:', gameId);
      const response = await api.makeStockfishMove?.(gameId, move);
      if (!response) {
        throw new Error('Invalid response from API');
      }
      console.log('✅ Move successful:', response);
      dispatch({ type: 'UPDATE_STOCKFISH_GAME', payload: response });
      return response;
    } catch (error) {
      console.error('❌ Failed to make Stockfish move:', error);
      
      // Create a more detailed error message
      let errorMessage = 'Failed to make move';
      if (error.response?.status === 400) {
        errorMessage = `Invalid move: ${error.response?.data?.detail || error.message}`;
      } else if (error.response?.status === 503) {
        errorMessage = `Service unavailable: ${error.response?.data?.detail || 'Backend server is not responding'}`;
      } else if (error.response?.status) {
        errorMessage = `Server error (${error.response.status}): ${error.response?.data?.detail || error.message}`;
      } else if (error.code === 'ECONNREFUSED' || error.message.includes('Network Error')) {
        errorMessage = 'Cannot connect to game server. Make sure the backend is running on port 8081.';
      } else {
        errorMessage = error.message;
      }
      
      const enhancedError = new Error(errorMessage);
      enhancedError.originalError = error;
      throw enhancedError;
    }
  };

  const overrideStockfishPosition = async (gameId, fen) => {
    try {
      if (!gameId) throw new Error('No game id');
      const response = await api.overrideStockfishPosition?.(gameId, fen);
      if (!response || !response.fen) throw new Error('Invalid override response');
      dispatch({ type: 'UPDATE_STOCKFISH_GAME', payload: { fen: response.fen } });
      return response;
    } catch (error) {
      console.error('❌ Failed to override Stockfish position:', error);
      throw error;
    }
  };

  const endStockfishGame = async () => {
    try {
      if (state.stockfishGame?.game_id) {
        await api.endStockfishGame?.(state.stockfishGame.game_id);
      }
      dispatch({ type: 'END_STOCKFISH_GAME' });
    } catch (error) {
      console.error('❌ Failed to end Stockfish game:', error);
      // Still dispatch the action to clean up local state
      dispatch({ type: 'END_STOCKFISH_GAME' });
    }
  };

  const undoStockfishMove = async () => {
    try {
      if (state.stockfishGame?.game_id) {
        const response = await api.undoStockfishMove?.(state.stockfishGame.game_id);
        dispatch({ type: 'UPDATE_STOCKFISH_GAME', payload: response });
      }
    } catch (error) {
      console.error('❌ Failed to undo Stockfish move:', error);
    }
  };

  const redoStockfishMove = async () => {
    try {
      if (state.stockfishGame?.game_id) {
        const response = await api.redoStockfishMove?.(state.stockfishGame.game_id);
        dispatch({ type: 'UPDATE_STOCKFISH_GAME', payload: response });
      }
    } catch (error) {
      console.error('❌ Failed to redo Stockfish move:', error);
    }
  };

  const actions = {
    startGame,
    endGame,
    updateScore,
    updateSettings,
    resetGame,
    startStockfishGame,
    makeStockfishMove,
    endStockfishGame,
    undoStockfishMove,
  redoStockfishMove,
  overrideStockfishPosition
  };

  return (
    <GameContext.Provider value={{
      state,
      actions,
      // Legacy support
      startGame,
      endGame,
      updateScore,
      updateSettings,
      resetGame
    }}>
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
