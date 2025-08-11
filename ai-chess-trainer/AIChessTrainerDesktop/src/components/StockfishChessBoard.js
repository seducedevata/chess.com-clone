import { Chess } from 'chess.js';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Dimensions,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

// Chess.com exact replica sizing and colors
const { width, height } = Dimensions.get('window');
const BOARD_SIZE = Math.min(width * 0.7, height * 0.75, 600); // Perfect size like chess.com
const SQUARE_SIZE = BOARD_SIZE / 8;
const PIECE_SIZE = SQUARE_SIZE * 0.85;

// Chess.com exact piece symbols - clean and professional
const PIECE_SYMBOLS = {
  'p': '♟', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚',
  'P': '♙', 'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔',
};

const StockfishChessBoard = ({ onMove, fen, orientation = 'white', isLoading = false }) => {
  const [game, setGame] = useState(() => new Chess());
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [possibleMoves, setPossibleMoves] = useState([]);

  // Update game when FEN changes
  useEffect(() => {
    if (fen) {
      try {
        const newGame = new Chess(fen);
        setGame(newGame);
        setSelectedSquare(null);
        setPossibleMoves([]);
      } catch (error) {
        console.error('Invalid FEN:', fen, error);
      }
    }
  }, [fen]);

  const handleSquarePress = useCallback((row, col) => {
    if (isLoading) {
      return;
    }

    const square = String.fromCharCode(97 + col) + (8 - row);
    
    if (selectedSquare) {
      // Deselect if clicking same square
      if (selectedSquare === square) {
        setSelectedSquare(null);
        setPossibleMoves([]);
        return;
      }

      // Try to make a move
      try {
        const moveObj = {
          from: selectedSquare,
          to: square,
          promotion: 'q', // Always promote to queen for simplicity
        };

        // Test if move is legal
        const testGame = new Chess(game.fen());
        const move = testGame.move(moveObj);

        if (move) {
          // Call the onMove callback with the move in UCI format
          const uciMove = selectedSquare + square + (move.promotion || '');
          onMove(uciMove);
          setSelectedSquare(null);
          setPossibleMoves([]);
        } else {
          // Try to select the destination square if it has a piece
          const piece = game.get(square);
          if (piece && piece.color === game.turn()) {
            setSelectedSquare(square);
            const moves = game.moves({ square, verbose: true });
            setPossibleMoves(moves.map(m => m.to));
          } else {
            setSelectedSquare(null);
            setPossibleMoves([]);
          }
        }
      } catch (error) {
        console.error('Move error:', error);
        setSelectedSquare(null);
        setPossibleMoves([]);
      }
    } else {
      // Select a piece
      const piece = game.get(square);

      if (piece && piece.color === game.turn()) {
        setSelectedSquare(square);
        const moves = game.moves({ square, verbose: true });
        setPossibleMoves(moves.map(m => m.to));
      } else {
        setSelectedSquare(null);
        setPossibleMoves([]);
      }
    }
  }, [selectedSquare, game, onMove, isLoading]);

  const renderSquare = useCallback((piece, row, col) => {
    const square = String.fromCharCode(97 + col) + (8 - row);
    const isLight = (row + col) % 2 === 0;
    const isSelected = selectedSquare === square;
    const isPossibleMove = possibleMoves.includes(square);

    return (
      <TouchableOpacity
        key={`${row}-${col}`}
        style={[
          styles.square,
          isLight ? styles.lightSquare : styles.darkSquare,
          isSelected && styles.selectedSquare,
          isPossibleMove && styles.possibleMoveSquare,
        ]}
        onPress={() => handleSquarePress(row, col)}
        activeOpacity={0.7}
        disabled={isLoading}
      >
        <Text style={[
          styles.piece,
          piece && piece.color === 'w' ? styles.whitePiece : styles.blackPiece,
        ]}>
          {piece ? PIECE_SYMBOLS[piece.color === 'w' ? piece.type.toUpperCase() : piece.type] : ''}
        </Text>

        {/* Move indicator for empty squares */}
        {isPossibleMove && !piece && (
          <View style={styles.moveIndicator} />
        )}

        {/* Capture indicator for occupied squares */}
        {isPossibleMove && piece && (
          <View style={styles.captureIndicator} />
        )}
      </TouchableOpacity>
    );
  }, [selectedSquare, possibleMoves, handleSquarePress, isLoading]);

  // Get current board state
  const board = game.board();

  // Flip board if playing as black
  const displayBoard = orientation === 'black' ? [...board].reverse().map(row => [...row].reverse()) : board;

  return (
    <View style={styles.container}>
      <View style={styles.boardContainer}>
        {/* Chess board with embedded coordinates */}
        <View style={styles.boardWithBorder}>
          {/* Board content */}
          <View style={styles.board}>
            {displayBoard.map((row, rowIndex) => (
              <View key={rowIndex} style={styles.row}>
                {row.map((piece, colIndex) => {
                  // Adjust indices if board is flipped
                  const actualRow = orientation === 'black' ? 7 - rowIndex : rowIndex;
                  const actualCol = orientation === 'black' ? 7 - colIndex : colIndex;
                  return renderSquare(piece, actualRow, actualCol);
                })}
              </View>
            ))}
          </View>
          
          {/* Coordinate labels */}
          {/* File labels (a-h) at bottom */}
          <View style={styles.fileLabelsBottom}>
            {(orientation === 'black' ? ['h','g','f','e','d','c','b','a'] : ['a','b','c','d','e','f','g','h']).map((file, index) => (
              <View key={file} style={styles.fileLabel}>
                <Text style={styles.coordinateText}>{file}</Text>
              </View>
            ))}
          </View>
          
          {/* Rank labels (1-8) at left */}
          <View style={styles.rankLabelsLeft}>
            {(orientation === 'black' ? [1,2,3,4,5,6,7,8] : [8,7,6,5,4,3,2,1]).map((rank, index) => (
              <View key={rank} style={[styles.rankLabel, { top: index * SQUARE_SIZE }]}>
                <Text style={styles.coordinateText}>{rank}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
      
      {/* Loading overlay */}
      {isLoading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#6c5ce7" />
          <Text style={styles.loadingText}>Processing move...</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#2C2C2C', // Chess.com dark background
    flex: 1,
  },
  boardContainer: {
    position: 'relative',
    backgroundColor: 'transparent',
  },
  boardWithBorder: {
    position: 'relative',
    backgroundColor: '#B58863', // Chess.com border color
    padding: 20, // Space for coordinates
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    backgroundColor: '#F0D9B5',
    position: 'relative',
  },
  row: {
    flexDirection: 'row',
  },
  square: {
    width: SQUARE_SIZE,
    height: SQUARE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  lightSquare: {
    backgroundColor: '#F0D9B5', // Chess.com exact light square color
  },
  darkSquare: {
    backgroundColor: '#B58863', // Chess.com exact dark square color
  },
  selectedSquare: {
    backgroundColor: '#F7EC74', // Chess.com selection highlight
    borderWidth: 0,
  },
  possibleMoveSquare: {
    backgroundColor: 'rgba(100, 111, 64, 0.3)', // Subtle move hints
  },
  lastMoveSquare: {
    backgroundColor: 'rgba(255, 255, 0, 0.3)', // Last move highlight
  },
  piece: {
    fontSize: PIECE_SIZE,
    textAlign: 'center',
    fontWeight: '400',
    lineHeight: SQUARE_SIZE,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontFamily: 'System', // Use system font for consistency
  },
  whitePiece: {
    color: '#FFFFFF', // Pure white pieces
    textShadowColor: 'rgba(0, 0, 0, 0.9)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  blackPiece: {
    color: '#000000', // Pure black pieces
    textShadowColor: 'rgba(255, 255, 255, 0.4)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 1,
  },
  // Coordinate styles - outside the board
  fileLabelsBottom: {
    position: 'absolute',
    bottom: 0,
    left: 20,
    right: 20,
    height: 20,
    flexDirection: 'row',
    pointerEvents: 'none',
  },
  rankLabelsLeft: {
    position: 'absolute',
    left: 0,
    top: 20,
    bottom: 20,
    width: 20,
    pointerEvents: 'none',
  },
  fileLabel: {
    flex: 1,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankLabel: {
    position: 'absolute',
    width: 20,
    height: SQUARE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  coordinateText: {
    color: '#F0D9B5', // Light cream color for contrast against brown
    fontSize: 14,
    fontWeight: 'bold',
    fontFamily: 'System',
  },
  moveIndicator: {
    position: 'absolute',
    width: SQUARE_SIZE * 0.3,
    height: SQUARE_SIZE * 0.3,
    borderRadius: SQUARE_SIZE * 0.15,
    backgroundColor: 'rgba(130, 151, 105, 0.7)', // Chess.com green
    top: (SQUARE_SIZE - SQUARE_SIZE * 0.3) / 2,
    left: (SQUARE_SIZE - SQUARE_SIZE * 0.3) / 2,
  },
  captureIndicator: {
    position: 'absolute',
    width: SQUARE_SIZE * 0.85,
    height: SQUARE_SIZE * 0.85,
    borderRadius: SQUARE_SIZE * 0.425,
    borderWidth: 3,
    borderColor: 'rgba(130, 151, 105, 0.7)',
    backgroundColor: 'transparent',
    top: (SQUARE_SIZE - SQUARE_SIZE * 0.85) / 2,
    left: (SQUARE_SIZE - SQUARE_SIZE * 0.85) / 2,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
    zIndex: 1000,
  },
  loadingText: {
    color: '#f7fafc',
    marginTop: 12,
    fontSize: 16,
    fontWeight: '600',
  },
});

export default StockfishChessBoard;
