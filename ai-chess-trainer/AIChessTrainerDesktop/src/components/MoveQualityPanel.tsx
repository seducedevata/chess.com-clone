import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';

type MoveQualityAnalysis = {
  player_move?: string;
  best_move?: string;
  depth?: number;
};

type MoveQuality = {
  quality: 'Best Move' | 'Excellent' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder' | string;
  analysis?: MoveQualityAnalysis;
  centipawn_loss?: number | null;
  llm_explanation?: string;
};

type Props = {
  moveQuality?: MoveQuality | null;
};

const MoveQualityPanel: React.FC<Props> = ({ moveQuality }) => {
  const getQualityStyle = (quality: string): StyleProp<ViewStyle> => {
    switch (quality) {
      case 'Best Move':
        return styles.bestMove;
      case 'Excellent':
        return styles.excellentMove;
      case 'Good':
        return styles.goodMove;
      case 'Inaccuracy':
        return styles.inaccuracy;
      case 'Mistake':
        return styles.mistake;
      case 'Blunder':
        return styles.blunder;
      default:
        return styles.normalMove;
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Move Analysis</Text>
      {moveQuality ? (
        <>
          <View style={[styles.qualityIndicator, getQualityStyle(moveQuality.quality)]}>
            <Text style={styles.qualityText}>{moveQuality.quality}</Text>
          </View>
          <Text style={styles.detailText}>
            Your Move: <Text style={styles.boldText}>{moveQuality.analysis?.player_move || 'N/A'}</Text>
          </Text>
          <Text style={styles.detailText}>
            Best Move: <Text style={styles.boldText}>{moveQuality.analysis?.best_move || 'N/A'}</Text>
          </Text>
          {moveQuality.centipawn_loss !== null && moveQuality.centipawn_loss !== undefined && (
            <Text style={styles.detailText}>
              CP Loss: <Text style={styles.boldText}>{moveQuality.centipawn_loss}</Text>
            </Text>
          )}
          {moveQuality.llm_explanation ? (
            <Text style={styles.explanationText}>
              <Text style={styles.boldText}>AI Explanation:</Text> {moveQuality.llm_explanation}
            </Text>
          ) : null}
          <Text style={styles.detailText}>Depth: {moveQuality.analysis?.depth ?? 'N/A'}</Text>
        </>
      ) : (
        <Text style={styles.detailText}>Make a move to see analysis.</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 200,
    padding: 15,
    backgroundColor: '#2c2c54',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 10,
  },
  qualityIndicator: {
    paddingVertical: 8,
    paddingHorizontal: 15,
    borderRadius: 20,
    marginBottom: 10,
    minWidth: 120,
    alignItems: 'center',
  },
  qualityText: {
    color: '#fff',
    fontWeight: 'bold',
    textAlign: 'center',
    fontSize: 16,
  },
  detailText: {
    color: '#e0e0e0',
    fontSize: 14,
    marginBottom: 5,
  },
  boldText: {
    fontWeight: 'bold',
  },
  explanationText: {
    color: '#e0e0e0',
    fontSize: 12,
    marginTop: 10,
    fontStyle: 'italic',
  },
  bestMove: { backgroundColor: '#2ecc71' },
  excellentMove: { backgroundColor: '#1abc9c' },
  goodMove: { backgroundColor: '#3498db' },
  inaccuracy: { backgroundColor: '#f1c40f' },
  mistake: { backgroundColor: '#e67e22' },
  blunder: { backgroundColor: '#e74c3c' },
  normalMove: { backgroundColor: '#95a5a6' },
});

export default MoveQualityPanel;
