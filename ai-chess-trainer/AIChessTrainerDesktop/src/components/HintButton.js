import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { useGame } from '../context/GameContext';

const HintButton = () => {
  const { state, actions } = useGame();

  const handleHintPress = () => {
    actions.getHint();
  };

  return (
    <TouchableOpacity 
      style={[styles.button, state.loading && styles.buttonDisabled]} 
      onPress={handleHintPress}
      disabled={state.loading}
    >
      <Text style={styles.buttonText}>
        {state.loading ? 'Getting Hint...' : '💡 Get AI Hint'}
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 20,
    alignItems: 'center',
  },
  buttonDisabled: {
    backgroundColor: '#4a5568',
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default HintButton;