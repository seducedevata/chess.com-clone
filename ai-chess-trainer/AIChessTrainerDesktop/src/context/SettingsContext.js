import React, { createContext, useContext, useEffect, useReducer } from 'react';
import { apiService } from '../services/api';

const SettingsContext = createContext();

// Simple in-memory storage for React Native Windows
class SimpleStorage {
  constructor() {
    this.storage = new Map();
  }

  async getItem(key) {
    return this.storage.get(key) || null;
  }

  async setItem(key, value) {
    this.storage.set(key, value);
    console.log(`💾 Saved setting: ${key} = ${value}`);
  }

  async removeItem(key) {
    this.storage.delete(key);
  }
}

const storage = new SimpleStorage();

const STORAGE_KEYS = {
  BOARD_SIZE: 'board_size',
  DIFFICULTY: 'difficulty',
  ENGINE_DEPTH: 'engine_depth',
  UI_PREFERENCES: 'ui_preferences',
  TIME_CONTROL: 'time_control',
  SHOW_GOOD_MOVES: 'show_good_moves',
  STOCKFISH_TIME_LIMIT: 'stockfish_time_limit',
  ENABLE_AI_ANALYSIS: 'enable_ai_analysis',
  AI_ANALYSIS_MODEL: 'ai_analysis_model',
};

const initialState = {
  // UI Settings
  boardSize: 'large',
  difficulty: 'medium',

  // Engine Settings
  engineDepth: 15,

  // UI Preferences
  showCoordinates: false,
  showMoveHistory: true,
  autoNextPuzzle: true,

  // Loading states
  // Loading states
  loading: true,
  saving: false,

  // Stockfish game settings
  showGoodMoves: true,
  stockfishTimeLimit: 5, // seconds
  timeControl: 'unlimited', // New: 'unlimited', '3+0', '5+0', etc.
  enableAIAnalysis: true, // New: Toggle for DecodeChess-style analysis
  aiAnalysisModel: 'llama3.1:8b', // New: Selected AI model for analysis
};

function settingsReducer(state, action) {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };

    case 'SET_SAVING':
      return { ...state, saving: action.payload };

    case 'LOAD_SETTINGS':
      return { ...state, ...action.payload, loading: false };

    case 'SET_BOARD_SIZE':
      return { ...state, boardSize: action.payload };

    case 'SET_DIFFICULTY':
      return { ...state, difficulty: action.payload };

    case 'SET_ENGINE_DEPTH':
      return { ...state, engineDepth: action.payload };

    case 'SET_UI_PREFERENCE':
      return { ...state, [action.key]: action.value };

    case 'SET_SHOW_GOOD_MOVES':
      return { ...state, showGoodMoves: action.payload };

    case 'SET_STOCKFISH_TIME_LIMIT':
      return { ...state, stockfishTimeLimit: action.payload };

    case 'SET_TIME_CONTROL':
      return { ...state, timeControl: action.payload };

    case 'SET_ENABLE_AI_ANALYSIS':
      return { ...state, enableAIAnalysis: action.payload };

    case 'SET_AI_ANALYSIS_MODEL':
      return { ...state, aiAnalysisModel: action.payload };

    case 'RESET_SETTINGS':
      return { ...initialState, loading: false };

    default:
      return state;
  }
}

export const SettingsProvider = ({ children }) => {
  const [state, dispatch] = useReducer(settingsReducer, initialState);

  // Load settings on app start
  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      dispatch({ type: 'SET_LOADING', payload: true });

      // Load from storage
      const boardSize = await storage.getItem(STORAGE_KEYS.BOARD_SIZE);
      const difficulty = await storage.getItem(STORAGE_KEYS.DIFFICULTY);
      const engineDepth = await storage.getItem(STORAGE_KEYS.ENGINE_DEPTH);
      const uiPreferences = await storage.getItem(STORAGE_KEYS.UI_PREFERENCES);
      const timeControl = await storage.getItem(STORAGE_KEYS.TIME_CONTROL);
      const showGoodMoves = await storage.getItem(STORAGE_KEYS.SHOW_GOOD_MOVES);
      const stockfishTimeLimit = await storage.getItem(STORAGE_KEYS.STOCKFISH_TIME_LIMIT);
      const enableAIAnalysis = await storage.getItem(STORAGE_KEYS.ENABLE_AI_ANALYSIS);
      const aiAnalysisModel = await storage.getItem(STORAGE_KEYS.AI_ANALYSIS_MODEL);

      const loadedSettings = {
        boardSize: boardSize || 'large',
        difficulty: difficulty || 'medium',
        engineDepth: engineDepth ? parseInt(engineDepth, 10) : 15,
        ...(uiPreferences ? JSON.parse(uiPreferences) : {}),
        timeControl: timeControl || 'unlimited',
        showGoodMoves: showGoodMoves === 'true',
        stockfishTimeLimit: stockfishTimeLimit ? parseInt(stockfishTimeLimit, 10) : 5,
        enableAIAnalysis: enableAIAnalysis === 'true',
        aiAnalysisModel: aiAnalysisModel || 'llama3.1:8b',
      };

      dispatch({ type: 'LOAD_SETTINGS', payload: loadedSettings });

      console.log('⚙️ Settings loaded:', loadedSettings);
    } catch (error) {
      console.error('❌ Error loading settings:', error);
      dispatch({ type: 'SET_LOADING', payload: false });
    }
  };

  const saveToStorage = async (key, value) => {
    try {
      await storage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
    } catch (error) {
      console.error(`❌ Error saving ${key}:`, error);
    }
  };

  const actions = {
    setBoardSize: async (size) => {
      dispatch({ type: 'SET_BOARD_SIZE', payload: size });
      await saveToStorage(STORAGE_KEYS.BOARD_SIZE, size);
      console.log('📐 Board size saved:', size);
    },

    setDifficulty: async (difficulty) => {
      dispatch({ type: 'SET_DIFFICULTY', payload: difficulty });
      await saveToStorage(STORAGE_KEYS.DIFFICULTY, difficulty);
      console.log('🎯 Difficulty saved:', difficulty);
    },

    setEngineDepth: async (depth) => {
      try {
        dispatch({ type: 'SET_SAVING', payload: true });

        // Update local state first
        dispatch({ type: 'SET_ENGINE_DEPTH', payload: depth });

        // Save to storage
        await saveToStorage(STORAGE_KEYS.ENGINE_DEPTH, depth.toString());

        // Try to update backend (non-blocking)
        try {
          await apiService.setEngineDepth(depth);
          console.log('🏰 Engine depth saved to backend:', depth);
        } catch (backendError) {
          console.warn('⚠️ Backend update failed, but local setting saved:', backendError.message);
        }

        console.log('🏰 Engine depth saved locally:', depth);
      } catch (error) {
        console.error('❌ Error setting engine depth:', error);
        throw error; // Re-throw for UI error handling
      } finally {
        dispatch({ type: 'SET_SAVING', payload: false });
      }
    },

    setUIPreference: async (key, value) => {
      dispatch({ type: 'SET_UI_PREFERENCE', key, value });

      // Save UI preferences as a group
      const currentPreferences = {
        showCoordinates: state.showCoordinates,
        showMoveHistory: state.showMoveHistory,
        autoNextPuzzle: state.autoNextPuzzle,
        [key]: value,
      };

      await saveToStorage(STORAGE_KEYS.UI_PREFERENCES, currentPreferences);
      console.log('🎨 UI preference saved:', key, value);
    },

    setShowGoodMoves: async (value) => {
      dispatch({ type: 'SET_SHOW_GOOD_MOVES', payload: value });
      await saveToStorage(STORAGE_KEYS.SHOW_GOOD_MOVES, value.toString());
    },

    setStockfishTimeLimit: async (value) => {
      dispatch({ type: 'SET_STOCKFISH_TIME_LIMIT', payload: value });
      await saveToStorage(STORAGE_KEYS.STOCKFISH_TIME_LIMIT, value.toString());
    },

    setTimeControl: async (value) => {
      dispatch({ type: 'SET_TIME_CONTROL', payload: value });
      await saveToStorage(STORAGE_KEYS.TIME_CONTROL, value);
    },

    setEnableAIAnalysis: async (value) => {
      dispatch({ type: 'SET_ENABLE_AI_ANALYSIS', payload: value });
      await saveToStorage(STORAGE_KEYS.ENABLE_AI_ANALYSIS, value.toString());
    },

    setAIAnalysisModel: async (value) => {
      dispatch({ type: 'SET_AI_ANALYSIS_MODEL', payload: value });
      await saveToStorage(STORAGE_KEYS.AI_ANALYSIS_MODEL, value);
    },
      resetSettings: async () => {
      try {
        // Clear storage
        await storage.removeItem(STORAGE_KEYS.BOARD_SIZE);
        await storage.removeItem(STORAGE_KEYS.DIFFICULTY);
        await storage.removeItem(STORAGE_KEYS.ENGINE_DEPTH);
        await storage.removeItem(STORAGE_KEYS.UI_PREFERENCES);
        await storage.removeItem(STORAGE_KEYS.TIME_CONTROL);
        await storage.removeItem(STORAGE_KEYS.SHOW_GOOD_MOVES);
        await storage.removeItem(STORAGE_KEYS.STOCKFISH_TIME_LIMIT);
        await storage.removeItem(STORAGE_KEYS.ENABLE_AI_ANALYSIS);
        await storage.removeItem(STORAGE_KEYS.AI_ANALYSIS_MODEL);

        dispatch({ type: 'RESET_SETTINGS' });
        console.log('🔄 Settings reset to defaults');
      } catch (error) {
        console.error('❌ Error resetting settings:', error);
      }
    },

    // Sync with backend settings
    syncWithBackend: async () => {
      try {
        const backendSettings = await apiService.getSettings();

        // Update engine depth if different
        if (backendSettings.engine && backendSettings.engine.depth !== state.engineDepth) {
          dispatch({ type: 'SET_ENGINE_DEPTH', payload: backendSettings.engine.depth });
          await saveToStorage(STORAGE_KEYS.ENGINE_DEPTH, backendSettings.engine.depth.toString());
        }

        console.log('🔄 Settings synced with backend');
        return true;
      } catch (error) {
        console.warn('⚠️ Backend not available for sync, using local settings:', error.message);
        return false;
      }
    },
  };

  return (
    <SettingsContext.Provider value={{ state, actions }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used within a SettingsProvider');
  }
  return context;
};
