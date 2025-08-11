import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useGame } from '../context/GameContext';

const GameStats = ({ detailed = false }) => {
  const { state } = useGame();

  if (detailed) {
    return (
      <View style={styles.detailedContainer}>
        <Text style={styles.title}>Game Statistics</Text>
        
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Current Score:</Text>
          <Text style={styles.statValue}>{state.score}</Text>
        </View>
        
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Best Streak:</Text>
          <Text style={styles.statValue}>{state.streak}</Text>
        </View>
        
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Puzzles Solved:</Text>
          <Text style={styles.statValue}>{Math.floor(state.score / 10)}</Text>
        </View>
        
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Accuracy:</Text>
          <Text style={styles.statValue}>
            {state.score > 0 ? Math.round((state.score / (state.score + Math.abs(state.score * 0.2))) * 100) : 0}%
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.statItem}>
        <Text style={styles.statNumber}>{state.score}</Text>
        <Text style={styles.statLabel}>Score</Text>
      </View>
      
      <View style={styles.statItem}>
        <Text style={styles.statNumber}>{state.streak}</Text>
        <Text style={styles.statLabel}>Streak</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    gap: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#6c5ce7',
  },
  statLabel: {
    fontSize: 12,
    color: '#a0a0a0',
    marginTop: 2,
  },
  detailedContainer: {
    backgroundColor: '#2d3748',
    padding: 20,
    borderRadius: 10,
    marginTop: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 20,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#4a5568',
  },
  statValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#6c5ce7',
  },
});

export default GameStats;