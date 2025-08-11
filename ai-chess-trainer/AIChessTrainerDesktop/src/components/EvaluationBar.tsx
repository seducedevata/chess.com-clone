import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';

type Props = {
  evaluation: string;
};

const EvaluationBar: React.FC<Props> = ({ evaluation }) => {
  const animatedValue = useRef(new Animated.Value(50)).current; // Initial percentage

  useEffect(() => {
    const targetPercentage = getPercentage(evaluation);
    Animated.timing(animatedValue, {
      toValue: targetPercentage,
      duration: 300,
      useNativeDriver: false, // height animation doesn't support native driver
    }).start();
  }, [evaluation, animatedValue]);

  const getPercentage = (ev: string): number => {
    const safeEval = ev || '';
    if (safeEval.startsWith('Mate in')) {
      const mateIn = parseInt(safeEval.split(' ')[2], 10);
      return mateIn > 0 ? 100 : 0;
    } else if (safeEval.startsWith('Mated in')) {
      const matedIn = parseInt(safeEval.split(' ')[2], 10);
      return matedIn > 0 ? 0 : 100;
    }

    const evalFloat = parseFloat(safeEval);
    if (Number.isNaN(evalFloat)) return 50;

    const cappedEval = Math.max(-10, Math.min(10, evalFloat));
    const percentage = 50 + (cappedEval / 20) * 100;
    return Math.max(0, Math.min(100, percentage));
  };

  const formattedEvaluation = (ev: string): string => {
    const safeEval = ev || '';
    if (safeEval.startsWith('Mate in')) {
      const mateIn = parseInt(safeEval.split(' ')[2], 10);
      return `M${mateIn}`;
    } else if (safeEval.startsWith('Mated in')) {
      const matedIn = parseInt(safeEval.split(' ')[2], 10);
      return `-M${matedIn}`;
    }
    const evalFloat = parseFloat(safeEval);
    if (Number.isNaN(evalFloat)) return 'N/A';
    return evalFloat > 0 ? `+${evalFloat.toFixed(1)}` : evalFloat.toFixed(1);
  };

  const whiteHeight = animatedValue.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });
  const blackHeight = animatedValue.interpolate({
    inputRange: [0, 100],
    outputRange: ['100%', '0%'],
  });

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.bar, styles.whiteBar, { height: whiteHeight }]} />
      <Animated.View style={[styles.bar, styles.blackBar, { height: blackHeight }]} />
      <Text style={styles.evaluationText}>{formattedEvaluation(evaluation)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 40,
    height: '100%',
    backgroundColor: '#333',
    flexDirection: 'column',
    borderRadius: 5,
    overflow: 'hidden',
  },
  bar: {
    width: '100%',
  },
  whiteBar: {
    backgroundColor: '#fff',
  },
  blackBar: {
    backgroundColor: '#000',
  },
  evaluationText: {
    position: 'absolute',
    bottom: 5,
    color: '#fff',
    fontWeight: 'bold',
    alignSelf: 'center',
    fontSize: 12,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: -1, height: 1 },
    textShadowRadius: 5,
  },
});

export default EvaluationBar;
