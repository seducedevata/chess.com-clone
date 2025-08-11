import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:8081';

console.log('🔧 API Configuration:', {
  API_BASE_URL,
  NODE_ENV: process.env.NODE_ENV,
  REACT_APP_API_URL: process.env.REACT_APP_API_URL
});

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000, // Increased timeout
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add request interceptor for debugging
axiosInstance.interceptors.request.use(
  (config) => {
    console.log('🚀 API Request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      fullURL: `${config.baseURL}${config.url}`,
      data: config.data
    });
    return config;
  },
  (error) => {
    console.error('❌ API Request Error:', error);
    return Promise.reject(error);
  }
);

// Add response interceptor for debugging
axiosInstance.interceptors.response.use(
  (response) => {
    console.log('✅ API Response:', {
      status: response.status,
      url: response.config.url,
      data: response.data
    });
    return response;
  },
  (error) => {
    console.error('❌ API Response Error:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      url: error.config?.url,
      fullURL: error.config ? `${error.config.baseURL}${error.config.url}` : 'unknown',
      data: error.response?.data,
      message: error.message
    });
    return Promise.reject(error);
  }
);

export const api = {
  // Puzzle endpoints
  getPuzzle: async (difficulty = 'medium') => {
    const response = await axiosInstance.get(`/get_puzzle?difficulty=${difficulty}`);
    return response.data;
  },

  submitMove: async (moveData) => {
    const response = await axiosInstance.post('/submit_move', moveData);
    return response.data;
  },

  getHint: async (fen, difficulty = 'medium') => {
    const response = await axiosInstance.post('/get_hint', { fen, difficulty });
    return response.data.hint;
  },

  getTacticalHint: async (fen, difficulty = 'medium') => {
    const response = await axiosInstance.post('/get_tactical_hint', { fen, difficulty });
    return response.data.hint;
  },

  evaluatePosition: async (fen, depth = 15) => {
    const response = await axiosInstance.post('/evaluate_position', { fen, depth });
    return response.data;
  },

  // Stockfish game endpoints
  startStockfishGame: async (color, depth = 15) => {
    const response = await axiosInstance.post('/stockfish_game/start', { 
      player_color: color, 
      engine_depth: depth,
      time_control: null 
    });
    return response.data;
  },

  makeStockfishMove: async (gameId, move) => {
    const response = await axiosInstance.post('/stockfish_game/move', { game_id: gameId, move });
    return response.data;
  },

  endStockfishGame: async (gameId) => {
    // TODO: Implement this endpoint in the backend
    console.warn('endStockfishGame not implemented in backend yet');
    return { success: false, message: 'Not implemented' };
  },

  undoStockfishMove: async (gameId) => {
    // TODO: Implement this endpoint in the backend  
    console.warn('undoStockfishMove not implemented in backend yet');
    return { success: false, message: 'Not implemented' };
  },

  redoStockfishMove: async (gameId) => {
    // TODO: Implement this endpoint in the backend
    console.warn('redoStockfishMove not implemented in backend yet');
    return { success: false, message: 'Not implemented' };
  },

  overrideStockfishPosition: async (gameId, fen) => {
    const response = await axiosInstance.post('/stockfish_game/override_position', { game_id: gameId, fen });
    return response.data;
  },

  getGoodMoves: async (fen) => {
    const response = await axiosInstance.post('/stockfish_game/good_moves', { fen });
    return response.data;
  },

  analyzeMove: async (fen, move) => {
    const response = await axiosInstance.post('/stockfish_game/analyze_move', { fen, move });
    return response.data;
  },

  analyzePosition: async (fen) => {
    const response = await axiosInstance.post('/stockfish_game/analyze_position', { fen });
    return response.data;
  },

  askAI: async (fen, question, analysisContext = null) => {
    const response = await axiosInstance.post('/stockfish_game/ask_ai', { 
      fen, 
      question, 
      analysis_context: analysisContext 
    });
    return response.data;
  },

  getPositionThemes: async (fen) => {
    const response = await axiosInstance.get(`/stockfish_game/position_themes?fen=${encodeURIComponent(fen)}`);
    return response.data.themes || [];
  },

  // Game management
  startGame: async (userId, timeLimit = 300) => {
    const response = await axiosInstance.post('/start_game', null, {
      params: { user_id: userId, time_limit: timeLimit }
    });
    return response.data;
  },

  endGame: async (gameId) => {
    const response = await axiosInstance.post('/end_game', null, {
      params: { game_id: gameId }
    });
    return response.data;
  },

  // Stats endpoints
  getUserStats: async (userId) => {
    const response = await axiosInstance.get(`/stats/${userId}`);
    return response.data;
  },

  // Health check
  healthCheck: async () => {
    const response = await axiosInstance.get('/health');
    return response.data;
  }
};

export default api;
