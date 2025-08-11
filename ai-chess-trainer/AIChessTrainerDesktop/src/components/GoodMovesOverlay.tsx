import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';

const { width } = Dimensions.get('window');
const BOARD_SIZE = Math.min(width * 0.5, 600); // Should match SimpleChessBoard's BOARD_SIZE
const SQUARE_SIZE = BOARD_SIZE / 8;

type GoodMove = {
  move: string; // e.g., "e2e4"
};

type Props = {
  goodMoves: GoodMove[];
  boardOrientation?: 'white' | 'black';
};

const GoodMovesOverlay: React.FC<Props> = ({ goodMoves, boardOrientation = 'white' }) => {
  const getCoordinates = (square: string): { x: number; y: number } => {
    const col = square.charCodeAt(0) - 'a'.charCodeAt(0);
    const row = parseInt(square.charAt(1), 10) - 1;

    let x: number, y: number;
    if (boardOrientation === 'white') {
      x = col * SQUARE_SIZE + SQUARE_SIZE / 2;
      y = (7 - row) * SQUARE_SIZE + SQUARE_SIZE / 2;
    } else {
      x = (7 - col) * SQUARE_SIZE + SQUARE_SIZE / 2;
      y = row * SQUARE_SIZE + SQUARE_SIZE / 2;
    }
    return { x, y };
  };

  const renderArrow = (moveData: GoodMove) => {
    const fromSquare = moveData.move.substring(0, 2);
    const toSquare = moveData.move.substring(2, 4);

    const start = getCoordinates(fromSquare);
    const end = getCoordinates(toSquare);

    // Arrowhead calculations
    const angle = Math.atan2(end.y - start.y, end.x - start.x);
    const arrowLength = SQUARE_SIZE * 0.4; // Length of the arrowhead lines
    const arrowWidth = SQUARE_SIZE * 0.2; // Width of the arrowhead base

    const arrowPath = `M ${end.x} ${end.y}
                       L ${end.x - arrowLength * Math.cos(angle - Math.PI / 6)} ${end.y - arrowLength * Math.sin(angle - Math.PI / 6)}
                       L ${end.x - arrowLength * Math.cos(angle + Math.PI / 6)} ${end.y - arrowLength * Math.sin(angle + Math.PI / 6)}
                       Z`;

    return (
      <React.Fragment key={moveData.move}>
        <Line
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
          stroke="#2ecc71" // Green color for good moves
          strokeWidth="4"
          strokeLinecap="round"
        />
        <Path d={arrowPath} fill="#2ecc71" />
      </React.Fragment>
    );
  };

  return (
    <View style={styles.container}>
      <Svg height={BOARD_SIZE} width={BOARD_SIZE}>
        {goodMoves.map((moveData: GoodMove) => renderArrow(moveData))}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});

export default GoodMovesOverlay;
