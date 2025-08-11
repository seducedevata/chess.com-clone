import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

const Timer = ({ initialTime, onTimeUp }) => {
  const [timeLeft, setTimeLeft] = useState(initialTime);
  const [isActive, setIsActive] = useState(true);

  useEffect(() => {
    let interval = null;

    if (isActive && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft((prevTime) => {
          if (prevTime <= 1) {
            setIsActive(false);
            onTimeUp();
            return 0;
          }
          return prevTime - 1;
        });
      }, 1000);
    } else if (timeLeft === 0) {
      setIsActive(false);
      onTimeUp();
    }

    return () => clearInterval(interval);
  }, [isActive, timeLeft, onTimeUp]);

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = () => {
    if (timeLeft <= 30) return 'text-red-400';
    if (timeLeft <= 60) return 'text-yellow-400';
    return 'text-green-400';
  };

  return (
    <motion.div
      initial={{ scale: 0.8, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className="text-center"
    >
      <div className="text-sm text-gray-300 mb-1">Time Remaining</div>
      <motion.div
        className={`text-3xl font-mono font-bold ${getTimeColor()}`}
        animate={{
          scale: timeLeft <= 10 ? [1, 1.1, 1] : 1,
          color: timeLeft <= 30 ? '#ef4444' : timeLeft <= 60 ? '#f59e0b' : '#10b981'
        }}
        transition={{
          duration: 0.5,
          repeat: timeLeft <= 10 ? Infinity : 0,
          repeatType: "reverse"
        }}
      >
        {formatTime(timeLeft)}
      </motion.div>
      
      <div className="w-full bg-slate-700 rounded-full h-2 mt-2">
        <motion.div
          className={`h-2 rounded-full ${
            timeLeft <= 30 ? 'bg-red-500' : 
            timeLeft <= 60 ? 'bg-yellow-500' : 'bg-green-500'
          }`}
          initial={{ width: '100%' }}
          animate={{ width: `${(timeLeft / initialTime) * 100}%` }}
          transition={{ duration: 1 }}
        />
      </div>
    </motion.div>
  );
};

export default Timer;
