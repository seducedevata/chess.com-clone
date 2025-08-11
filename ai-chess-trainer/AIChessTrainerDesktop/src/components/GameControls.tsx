import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useGame } from '../context/GameContext';

type Props = {
  onNewGame?: () => void;
  onResign?: () => void;
};

const GameControls: React.FC<Props> = ({ onNewGame, onResign }) => {
  const { state: gameState, actions: gameActions } = useGame();

  const canUndo = !!gameState.stockfishGame?.history?.length;
  const canRedo = !!(gameState as any).stockfishRedoHistory?.length;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.button, !canUndo && styles.disabledButton]}
        onPress={gameActions.undoStockfishMove}
        disabled={!canUndo}
      >
        <Text style={styles.buttonText}>Undo</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.button, !canRedo && styles.disabledButton]}
        onPress={gameActions.redoStockfishMove}
        disabled={!canRedo}
      >
        <Text style={styles.buttonText}>Redo</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.button} onPress={onNewGame}>
        <Text style={styles.buttonText}>New Game</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.button} onPress={onResign}>
        <Text style={styles.buttonText}>Resign</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    padding: 10,
  },
  button: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 5,
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  disabledButton: {
    backgroundColor: '#95a5a6',
  },
});

export default GameControls;
