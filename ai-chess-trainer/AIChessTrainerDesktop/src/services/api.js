import axios from 'axios';

const API_BASE_URL = 'http://localhost:8081';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for debugging
api.interceptors.request.use(
  (config) => {
    console.log('API Request:', config.method.toUpperCase(), config.url, config.data);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for debugging
api.interceptors.response.use(
  (response) => {
    console.log(`✅ API Success: ${response.config.method?.toUpperCase()} ${response.config.url} - ${response.status}`);
    return response;
  },
  (error) => {
    const method = error.config?.method?.toUpperCase() || 'UNKNOWN';
    const url = error.config?.url || 'unknown';
    const status = error.response?.status || 'NO_RESPONSE';
    const message = error.response?.data?.detail || error.message;
    
    console.error(`❌ API Error: ${method} ${url} - ${status}`);
    console.error(`   Message: ${message}`);
    
    if (error.code === 'ECONNREFUSED') {
      console.error('   🔌 Backend server is not running! Start it with: npm run start-backend');
    } else if (error.code === 'TIMEOUT') {
      console.error('   ⏱️  Request timed out - backend might be slow or stuck');
    }
    
    return Promise.reject(error);
  }
);

export const apiService = {
  // Puzzle endpoints
  getPuzzle: async (difficulty = 'medium') => {
    // Add timestamp to prevent caching
    const timestamp = Date.now();
    const response = await api.get(`/get_puzzle?difficulty=${difficulty}&t=${timestamp}`);
    return response.data;
  },

  submitMove: async (moveData) => {
    const response = await api.post('/submit_move', moveData);
    return response.data;
  },

  getHint: async (fen, difficulty = 'medium', hintNumber = 1) => {
    const response = await api.post('/get_hint', { 
      fen, 
      difficulty,
      context: { hint_number: hintNumber }
    });
    return response.data;
  },

  getOpponentMove: async (fen, difficulty = 'medium') => {
    const response = await api.post('/get_opponent_move', { 
      fen, 
      difficulty 
    });
    return response.data;
  },

  // Game management
  startGame: async (userId, timeLimit = 300) => {
    const response = await api.post('/start_game', null, {
      params: { user_id: userId, time_limit: timeLimit }
    });
    return response.data;
  },

  endGame: async (gameId) => {
    const response = await api.post('/end_game', null, {
      params: { game_id: gameId }
    });
    return response.data;
  },

  // Stats endpoints
  getUserStats: async (userId) => {
    const response = await api.get(`/stats/${userId}`);
    return response.data;
  },

  // Health check
  healthCheck: async () => {
    const response = await api.get('/health');
    return response.data;
  },

  // Model configuration
  getAvailableModels: async () => {
    const response = await api.get('/models');
    return response.data;
  },

  setModel: async (modelName) => {
    const response = await api.post('/set_model', { model_name: modelName });
    return response.data;
  },

  getModelStatus: async () => {
    const response = await api.get('/model_status');
    return response.data;
  },

  // Settings endpoints
  getSettings: async () => {
    const response = await api.get('/settings');
    return response.data;
  },

  setEngineDepth: async (depth) => {
    const response = await api.post('/settings/engine/depth', { depth });
    return response.data;
  },

  updateEngineSettings: async (settings) => {
    const response = await api.post('/settings/engine', settings);
    return response.data;
  },

  // Stockfish game endpoints
  startStockfishGame: async (playerColor, engineDepth) => {
    const response = await api.post('/stockfish_game/start', { player_color: playerColor, engine_depth: engineDepth });
    return response.data;
  },

  makeStockfishMove: async (gameId, move) => {
    const response = await api.post('/stockfish_game/move', { game_id: gameId, move: move });
    return response.data;
  },

  getStockfishEvaluation: async (fen) => {
    const response = await api.get(`/stockfish_game/evaluation?fen=${fen}`);
    return response.data;
  },

  analyzeMove: async (fen, move) => {
    const response = await api.post('/stockfish_game/analyze_move', { fen, move });
    return response.data;
  },

  getGoodMoves: async (fen) => {
    const response = await api.post('/stockfish_game/good_moves', { fen });
    return response.data;
  },

  // AI Analysis Endpoints
  analyzePosition: async (fen, depth) => {
    const response = await api.post('/stockfish_game/analyze_position', { fen, depth });
    return response.data;
  },

  explainMove: async (fen, move_uci, analysis_context) => {
    const response = await api.post('/stockfish_game/explain_move', { fen, move_uci, analysis_context });
    return response.data;
  },

  getPositionThemes: async (fen) => {
    const response = await api.get(`/stockfish_game/position_themes?fen=${fen}`);
    return response.data;
  },

  suggestAlternatives: async (fen, move_uci, analysis_context) => {
    const response = await api.post('/stockfish_game/suggest_alternatives', { fen, move_uci, analysis_context });
    return response.data;
  },

  askAI: async (fen, question, analysis_context) => {
    const response = await api.post('/stockfish_game/ask_ai', { fen, question, analysis_context });
    return response.data;
  },
};

export default apiService;
