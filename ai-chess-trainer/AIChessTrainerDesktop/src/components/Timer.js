import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useGame } from '../context/GameContext';

const Timer = () => {
  const { state, actions } = useGame();

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = (time, isActive) => {
    if (!isActive) return '#666666';
    if (time <= 30) return '#ff4757';
    if (time <= 60) return '#ffa502';
    return '#ffffff';
  };

  const isWhiteTurn = state.game?.turn() === 'w';

  return (
    <View style={styles.container}>
      {/* Black Timer (Top) */}
      <View style={[
        styles.timerContainer,
        !isWhiteTurn && styles.activeTimer
      ]}>
        <Text style={styles.playerLabel}>⚫ Black</Text>
        <Text style={[
          styles.timeText, 
          { color: getTimeColor(state.blackTime, !isWhiteTurn) }
        ]}>
          {formatTime(state.blackTime || 300)}
        </Text>
      </View>

      {/* Time Control Settings */}
      <View style={styles.settingsContainer}>
        <TouchableOpacity 
          style={styles.settingButton}
          onPress={() => actions.setTimeControl(180, 2)} // 3+2
        >
          <Text style={styles.settingText}>3+2</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.settingButton}
          onPress={() => actions.setTimeControl(300, 3)} // 5+3
        >
          <Text style={styles.settingText}>5+3</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.settingButton}
          onPress={() => actions.setTimeControl(600, 5)} // 10+5
        >
          <Text style={styles.settingText}>10+5</Text>
        </TouchableOpacity>
      </View>

      {/* White Timer (Bottom) */}
      <View style={[
        styles.timerContainer,
        isWhiteTurn && styles.activeTimer
      ]}>
        <Text style={styles.playerLabel}>⚪ White</Text>
        <Text style={[
          styles.timeText, 
          { color: getTimeColor(state.whiteTime, isWhiteTurn) }
        ]}>
          {formatTime(state.whiteTime || 300)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 10,
  },
  timerContainer: {
    backgroundColor: '#2d3748',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 10,
    minWidth: 120,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  activeTimer: {
    borderColor: '#4CAF50',
    backgroundColor: '#1a4d3a',
  },
  playerLabel: {
    fontSize: 12,
    color: '#a0a0a0',
    marginBottom: 2,
  },
  timeText: {
    fontSize: 18,
    fontWeight: 'bold',
    fontFamily: 'monospace',
  },
  settingsContainer: {
    flexDirection: 'row',
    gap: 5,
  },
  settingButton: {
    backgroundColor: '#4a5568',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  settingText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: 'bold',
  },
});

export default Timer;