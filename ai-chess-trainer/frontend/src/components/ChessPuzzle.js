import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Chess } from 'chess.js';
import Timer from './Timer';
import HintButton from './HintButton';
import MoveHistory from './MoveHistory';
import StockfishChessBoard from './StockfishChessBoard';
import { useGame } from '../context/GameContext';
import { api } from '../services/api';

const ChessPuzzle = ({ gameSettings, onBackToMenu }) => {
  const [game, setGame] = useState(new Chess());
  const [fen, setFen] = useState('');
  const [currentPuzzle, setCurrentPuzzle] = useState(null);
  const [solution, setSolution] = useState([]);
  const [currentMoveIndex, setCurrentMoveIndex] = useState(0);
  const [isSolved, setIsSolved] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [hints, setHints] = useState([]);
  const [showHint, setShowHint] = useState(false);
  
  const { gameState, updateGameState } = useGame();

  useEffect(() => {
    loadNewPuzzle();
  }, []);

  const loadNewPuzzle = async () => {
    try {
      setIsLoading(true);
      const puzzle = await api.getPuzzle(gameSettings.difficulty);
      setCurrentPuzzle(puzzle);
      setSolution(puzzle.solution);
      setCurrentMoveIndex(0);
      setIsSolved(false);
      setFeedback('');
      
      const newGame = new Chess();
      newGame.load(puzzle.fen);
      setGame(newGame);
      setFen(newGame.fen());
      
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading puzzle:', error);
      setFeedback('Error loading puzzle. Please try again.');
      setIsLoading(false);
    }
  };

  const handleMove = async (move) => {
    try {
      const result = await api.submitMove({
        puzzle_id: currentPuzzle.id,
        move: move,
        time_taken: 0, // We'll add timing later
        user_id: gameSettings.userId
      });

      if (result.is_correct) {
        setFeedback(result.message);
        setScore(prev => prev + result.score_change);
        setStreak(prev => prev + 1);
        
        if (result.is_complete) {
          setIsSolved(true);
          setTimeout(() => {
            loadNewPuzzle();
          }, 2000);
        } else {
          setCurrentMoveIndex(prev => prev + 1);
        }
      } else {
        setFeedback(result.message);
        setStreak(0);
        setScore(prev => Math.max(0, prev + result.score_change));
      }
    } catch (error) {
      console.error('Error submitting move:', error);
      setFeedback('Error submitting move. Please try again.');
    }
  };

  const handleBoardMove = (uciMove) => {
    try {
      // Convert UCI move to chess.js move
      const from = uciMove.slice(0, 2);
      const to = uciMove.slice(2, 4);
      const promotion = uciMove.slice(4) || 'q';

      const move = game.move({
        from: from,
        to: to,
        promotion: promotion
      });

      if (move === null) {
        setFeedback('Invalid move!');
        return;
      }

      const moveSan = move.san;
      handleMove(moveSan);
      setFen(game.fen());
    } catch (error) {
      setFeedback('Invalid move!');
    }
  };

  const getHint = async () => {
    try {
      const hint = await api.getHint(fen, gameSettings.difficulty);
      setHints(prev => [...prev, hint]);
      setShowHint(true);
      setTimeout(() => setShowHint(false), 5000);
    } catch (error) {
      console.error('Error getting hint:', error);
      setFeedback('Error getting hint. Please try again.');
    }
  };

  const resetGame = () => {
    setScore(0);
    setStreak(0);
    setHints([]);
    loadNewPuzzle();
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel - Game Info */}
        <div className="space-y-6">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 shadow-xl"
          >
            <h2 className="text-2xl font-bold text-white mb-4">Game Info</h2>
            
            <div className="space-y-4">
              <div>
                <span className="text-gray-300">Difficulty:</span>
                <span className="ml-2 text-white font-semibold capitalize">{gameSettings.difficulty}</span>
              </div>
              
              <div>
                <span className="text-gray-300">Score:</span>
                <span className="ml-2 text-green-400 font-bold text-xl">{score}</span>
              </div>
              
              <div>
                <span className="text-gray-300">Streak:</span>
                <span className="ml-2 text-orange-400 font-bold text-xl">{streak}</span>
              </div>
              
              <Timer 
                initialTime={gameSettings.timeLimit}
                onTimeUp={() => setFeedback('Time\'s up! Game over.')}
              />
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 shadow-xl"
          >
            <h3 className="text-lg font-semibold text-white mb-3">Controls</h3>
            
            <div className="space-y-3">
              <button
                onClick={getHint}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                Get Hint
              </button>
              
              <button
                onClick={resetGame}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                Reset Game
              </button>
              
              <button
                onClick={onBackToMenu}
                className="w-full bg-gray-600 hover:bg-gray-700 text-white font-semibold py-2 px-4 rounded-lg transition-colors"
              >
                Back to Menu
              </button>
            </div>
          </motion.div>
        </div>

        {/* Center Panel - Chess Board */}
        <div className="lg:col-span-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-6 shadow-xl"
          >
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-2xl font-bold text-white">Puzzle Challenge</h2>
              <div className="text-sm text-gray-300">
                Puzzle #{currentPuzzle?.id || 'Loading...'}
              </div>
            </div>

            <div className="mb-4">
              <StockfishChessBoard
                fen={fen}
                onMove={handleBoardMove}
                orientation="white"
                isLoading={isLoading}
              />
            </div>

            <AnimatePresence>
              {feedback && (
                <motion.div
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`p-4 rounded-lg text-center font-semibold ${
                    feedback.includes('correct') || feedback.includes('Excellent')
                      ? 'bg-green-600/20 text-green-300 border border-green-600'
                      : feedback.includes('incorrect') || feedback.includes('Invalid')
                      ? 'bg-red-600/20 text-red-300 border border-red-600'
                      : 'bg-blue-600/20 text-blue-300 border border-blue-600'
                  }`}
                >
                  {feedback}
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatePresence>
              {showHint && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="mt-4 p-4 bg-yellow-600/20 text-yellow-300 border border-yellow-600 rounded-lg"
                >
                  <h4 className="font-semibold mb-2">💡 Hint:</h4>
                  <p>{hints[hints.length - 1]}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default ChessPuzzle;
