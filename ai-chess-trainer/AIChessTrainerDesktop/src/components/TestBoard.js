import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Chess } from 'chess.js';

const { width } = Dimensions.get('window');
const BOARD_SIZE = Math.min(width - 40, 400);
const SQUARE_SIZE = BOARD_SIZE / 8;

// Simple piece symbols
const PIECE_SYMBOLS = {
  'p': '♟', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚',
  'P': '♙', 'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔'
};

const TestBoard = () => {
  // Create a test game with starting position
  const game = new Chess();
  const board = game.board();

  console.log('TestBoard - Game FEN:', game.fen());
  console.log('TestBoard - Board:', board);

  const renderSquare = (piece, row, col) => {
    const isLight = (row + col) % 2 === 0;

    return (
      <View
        key={`${row}-${col}`}
        style={[
          styles.square,
          isLight ? styles.lightSquare : styles.darkSquare,
        ]}
      >
        <Text style={styles.piece}>
          {piece ? PIECE_SYMBOLS[piece.color === 'w' ? piece.type.toUpperCase() : piece.type] : ''}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Test Chess Board</Text>
      <Text style={styles.fen}>FEN: {game.fen()}</Text>
      
      <View style={styles.board}>
        {board.map((row, rowIndex) =>
          row.map((piece, colIndex) =>
            renderSquare(piece, rowIndex, colIndex)
          )
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    padding: 20,
  },
  title: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  fen: {
    color: '#a0a0a0',
    fontSize: 12,
    marginBottom: 20,
    textAlign: 'center',
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 2,
    borderColor: '#8B4513',
  },
  square: {
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightSquare: {
    backgroundColor: '#F0D9B5',
  },
  darkSquare: {
    backgroundColor: '#B58863',
  },
  piece: {
    fontSize: SQUARE_SIZE * 0.6,
    textAlign: 'center',
  },
});

export default TestBoard;