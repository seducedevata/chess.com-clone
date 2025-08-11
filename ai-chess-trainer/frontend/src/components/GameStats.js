import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { api } from '../services/api';

const GameStats = ({ onBackToMenu }) => {
  const [stats, setStats] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      // For now, we'll use placeholder stats
      // In production, this would call: await api.getUserStats('player1')
      setStats({
        userId: 'player1',
        totalPuzzles: 42,
        correctPuzzles: 35,
        currentStreak: 3,
        bestStreak: 7,
        totalScore: 350,
        averageTime: 12.5,
        gamesPlayed: 8,
        accuracy: 83.3
      });
      setIsLoading(false);
    } catch (error) {
      console.error('Error loading stats:', error);
      setIsLoading(false);
    }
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
    <div className="max-w-4xl mx-auto px-4 py-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel rounded-2xl p-8"
      >
        <div className="flex justify-between items-center mb-8">
          <h1 className="text-3xl font-bold text-white">Game Statistics</h1>
          <button
            onClick={onBackToMenu}
            className="btn-secondary"
          >
            Back to Menu
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1 }}
            className="glass-panel p-6 text-center"
          >
            <div className="text-3xl font-bold text-green-400 mb-2">{stats?.totalPuzzles || 0}</div>
            <div className="text-gray-300">Total Puzzles</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="glass-panel p-6 text-center"
          >
            <div className="text-3xl font-bold text-blue-400 mb-2">{stats?.accuracy || 0}%</div>
            <div className="text-gray-300">Accuracy</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.3 }}
            className="glass-panel p-6 text-center"
          >
            <div className="text-3xl font-bold text-orange-400 mb-2">{stats?.bestStreak || 0}</div>
            <div className="text-gray-300">Best Streak</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.4 }}
            className="glass-panel p-6 text-center"
          >
            <div className="text-3xl font-bold text-purple-400 mb-2">{stats?.totalScore || 0}</div>
            <div className="text-gray-300">Total Score</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
            className="glass-panel p-6 text-center"
          >
            <div className="text-3xl font-bold text-yellow-400 mb-2">{stats?.gamesPlayed || 0}</div>
            <div className="text-gray-300">Games Played</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6 }}
            className="glass-panel p-6 text-center"
          >
            <div className="text-3xl font-bold text-teal-400 mb-2">{stats?.averageTime || 0}s</div>
            <div className="text-gray-300">Avg Time</div>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="mt-8 glass-panel p-6"
        >
          <h2 className="text-xl font-semibold text-white mb-4">Progress Overview</h2>
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <span className="text-gray-300">Correct Answers</span>
              <span className="text-green-400 font-semibold">{stats?.correctPuzzles || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-gray-300">Current Streak</span>
              <span className="text-blue-400 font-semibold">{stats?.currentStreak || 0}</span>
            </div>
            <div className="w-full bg-slate-700 rounded-full h-2">
              <div 
                className="bg-gradient-to-r from-green-500 to-blue-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${(stats?.correctPuzzles / stats?.totalPuzzles) * 100 || 0}%` }}
              />
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default GameStats;
