import { AnimatePresence, motion } from 'framer-motion';
import { useState } from 'react';
import './App.css';
import ChessPuzzle from './components/ChessPuzzle';
import GameStats from './components/GameStats';
import PlayVsStockfishScreen from './components/PlayVsStockfishScreen';
import { GameProvider } from './context/GameContext';

function App() {
  const [currentView, setCurrentView] = useState('menu');
  const [gameSettings, setGameSettings] = useState({
    difficulty: 'medium',
    timeLimit: 300, // 5 minutes
    userId: 'player1'
  });

  const startGame = () => {
    setCurrentView('game');
  };

  const startStockfishGame = () => {
    setCurrentView('stockfish');
  };

  const showStats = () => {
    setCurrentView('stats');
  };

  const backToMenu = () => {
    setCurrentView('menu');
  };

  return (
    <GameProvider>
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
        <div className="container mx-auto px-4 py-8">
          <AnimatePresence mode="wait">
            {currentView === 'menu' && (
              <motion.div
                key="menu"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-2xl mx-auto text-center"
              >
                <motion.h1 
                  className="text-6xl font-bold text-white mb-4"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  AI Chess Trainer
                </motion.h1>
                
                <motion.p 
                  className="text-xl text-gray-300 mb-8"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                >
                  Master chess tactics with AI-powered hints
                </motion.p>

                <motion.div 
                  className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-8 shadow-2xl"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.4 }}
                >
                  <h2 className="text-2xl font-semibold text-white mb-6">Game Settings</h2>
                  
                  <div className="space-y-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Difficulty
                      </label>
                      <select 
                        value={gameSettings.difficulty}
                        onChange={(e) => setGameSettings({...gameSettings, difficulty: e.target.value})}
                        className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-300 mb-2">
                        Time Limit (minutes)
                      </label>
                      <select 
                        value={gameSettings.timeLimit / 60}
                        onChange={(e) => setGameSettings({...gameSettings, timeLimit: parseInt(e.target.value) * 60})}
                        className="w-full px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="3">3 minutes</option>
                        <option value="5">5 minutes</option>
                        <option value="10">10 minutes</option>
                      </select>
                    </div>

                    <div className="flex gap-4 pt-4">
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={startGame}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                      >
                        Puzzle Rush
                      </motion.button>
                      
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={startStockfishGame}
                        className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
                      >
                        Play vs Stockfish
                      </motion.button>
                    </div>
                    
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={showStats}
                      className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors mt-2"
                    >
                      View Stats
                    </motion.button>
                  </div>
                </motion.div>
              </motion.div>
            )}

            {currentView === 'game' && (
              <motion.div
                key="game"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <ChessPuzzle 
                  gameSettings={gameSettings}
                  onBackToMenu={backToMenu}
                />
              </motion.div>
            )}

            {currentView === 'stockfish' && (
              <motion.div
                key="stockfish"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <PlayVsStockfishScreen onBack={backToMenu} />
              </motion.div>
            )}

            {currentView === 'stats' && (
              <motion.div
                key="stats"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
              >
                <GameStats onBackToMenu={backToMenu} />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </GameProvider>
  );
}

export default App;
