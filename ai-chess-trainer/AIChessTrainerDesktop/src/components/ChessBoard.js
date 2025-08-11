import { Chess } from 'chess.js';
import React, { useEffect, useState } from 'react';
import {
    Dimensions,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useGame } from '../context/GameContext';
import { useSettings } from '../context/SettingsContext';

const { width, height } = Dimensions.get('window');

// Board size options - much larger for desktop
const BOARD_SIZE_OPTIONS = {
  small: Math.min(width * 0.35, height * 0.6, 500),
  medium: Math.min(width * 0.45, height * 0.7, 650),
  large: Math.min(width * 0.55, height * 0.8, 800),
  xlarge: Math.min(width * 0.65, height * 0.85, 950),
};

// Professional chess piece symbols (Lichess style)
const PIECE_SYMBOLS = {
  'p': '♟︎', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚',
  'P': '♙', 'R': '♖', 'N': '♘', 'B': '♗', 'Q': '♕', 'K': '♔',
};

const ChessBoard = () => {
  const { state, actions } = useGame();
  const { state: settings, actions: settingsActions } = useSettings();
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [possibleMoves, setPossibleMoves] = useState([]);
  const [engineThinking, setEngineThinking] = useState(false);
  const [lastMoveNotification, setLastMoveNotification] = useState(null);
  const [boardFlipped, setBoardFlipped] = useState(false);
  const [stockfishStatus, setStockfishStatus] = useState('unknown'); // 'online', 'offline', 'checking', 'unknown'

  // Clear move result feedback after 5 seconds
  useEffect(() => {
    if (state.moveResult) {
      const timer = setTimeout(() => {
        actions.clearMoveResult();
        console.log('🕐 Move feedback cleared automatically');
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [state.moveResult, actions]);

  // Clear selection when game state changes (after moves)
  useEffect(() => {
    setSelectedSquare(null);
    setPossibleMoves([]);
  }, [state.game]);

  // Handle automatic opponent responses in puzzle mode
  useEffect(() => {
    const handlePuzzleFlow = async () => {
      // Only auto-respond if it's Black's turn and we're in puzzle mode
      if (state.game && state.game.turn() === 'b' && state.currentPuzzle && !engineThinking) {
        // Check if this is after a player move (not initial position)
        if (state.moveHistory.length > 0) {
          setEngineThinking(true);
          setLastMoveNotification("🤖 Stockfish is calculating best defense...");
          
          // Add timeout to prevent getting stuck
          const timeoutId = setTimeout(() => {
            console.warn('⏰ Stockfish timeout - forcing engine thinking to false');
            setEngineThinking(false);
            setLastMoveNotification("⏰ Engine timeout - continuing...");
          }, 5000); // 5 second maximum timeout
          
          // Simulate Stockfish thinking time
          setTimeout(async () => {
            try {
              const response = await Promise.race([
                actions.getOpponentMove(),
                new Promise((_, reject) => 
                  setTimeout(() => reject(new Error('Timeout')), 3000)
                )
              ]);
              
              clearTimeout(timeoutId); // Clear the timeout if we got a response
              
              if (response && response.move) {
                console.log(`🤖 Stockfish responds with: ${response.move}`);
                setLastMoveNotification(`🤖 Stockfish played: ${response.move}`);
                
                // Clear notification after 2 seconds
                setTimeout(() => {
                  setLastMoveNotification(null);
                }, 2000);
              } else {
                console.warn('🤖 No move received from Stockfish');
                setLastMoveNotification("🤖 Stockfish passed");
              }
              
              setEngineThinking(false);
            } catch (error) {
              clearTimeout(timeoutId);
              console.error('❌ Error getting opponent response:', error);
              setEngineThinking(false);
              setLastMoveNotification("❌ Engine error - your turn!");
              
              // Clear error message after 3 seconds
              setTimeout(() => {
                setLastMoveNotification(null);
              }, 3000);
            }
          }, 1000); // 1 second thinking time
        }
      }
    };

    handlePuzzleFlow();
  }, [state.game, state.moveHistory.length, engineThinking, actions, state.currentPuzzle]);

  // Check Stockfish status on component mount and periodically
  useEffect(() => {
    const checkStockfishStatus = async () => {
      setStockfishStatus('checking');
      try {
        const response = await fetch('http://localhost:8081/health', { 
          method: 'GET',
          timeout: 3000 
        });
        
        if (response.ok) {
          setStockfishStatus('online');
          console.log('✅ Stockfish backend is reachable');
        } else {
          setStockfishStatus('offline');
          console.log('❌ Stockfish backend responded with error');
        }
      } catch (error) {
        setStockfishStatus('offline');
        console.log('❌ Stockfish backend is unreachable:', error.message);
      }
    };

    // Check immediately
    checkStockfishStatus();
    
    // Check every 30 seconds
    const interval = setInterval(checkStockfishStatus, 30000);
    
    return () => clearInterval(interval);
  }, []);

  // Show move feedback
  useEffect(() => {
    if (state.moveResult) {
      if (state.moveResult.correct) {
        if (state.moveResult.puzzle_solved) {
          setLastMoveNotification(`🎉 Puzzle solved! +${state.moveResult.points} points`);
        } else {
          setLastMoveNotification(`✅ Good move! Stockfish will respond...`);
        }
      } else {
        setLastMoveNotification(`❌ Not the best move. ${state.moveResult.hint || 'Try again!'}`);
      }
      
      // Clear notification after 3 seconds
      setTimeout(() => {
        setLastMoveNotification(null);
      }, 3000);
    }
  }, [state.moveResult]);
  
  // Don't block on settings loading - use defaults if needed
  const boardSize = settings.loading ? 'medium' : settings.boardSize;
  
  const BOARD_SIZE = BOARD_SIZE_OPTIONS[boardSize];
  const SQUARE_SIZE = BOARD_SIZE / 8;

  // Safety check for game state
  if (!state.game) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Initializing game...</Text>
      </View>
    );
  }

  const board = state.game.board();

  // Debug logging
  console.log('🎲 Current puzzle:', state.currentPuzzle?.id);
  console.log('🏁 Game FEN:', state.game.fen());
  console.log('🎮 Current turn:', state.game.turn());
  console.log('📋 Board state:', board);
  console.log('🔧 Settings loading:', settings.loading);
  console.log('📐 Board size:', settings.boardSize, 'BOARD_SIZE:', BOARD_SIZE);

  const handleSquarePress = (row, col) => {
    // Don't allow moves when engine is thinking or it's Black's turn (in puzzle mode)
    if (engineThinking) {
      console.log('🚫 Cannot move: Engine is thinking');
      return;
    }
    
    if (state.currentPuzzle && state.game.turn() === 'b') {
      console.log('🚫 Cannot move: It\'s Black\'s turn - engine will respond automatically');
      return;
    }

    const square = String.fromCharCode(97 + col) + (8 - row);
    console.log(`🖱️ Square pressed: ${square} (${row}, ${col})`);
    console.log(`🎯 Selected: ${selectedSquare}, Turn: ${state.game.turn()}`);

    if (selectedSquare) {
      // Attempting to make a move
      if (selectedSquare === square) {
        // Clicking same square - deselect
        console.log(`🔄 Deselecting ${square}`);
        setSelectedSquare(null);
        setPossibleMoves([]);
        return;
      }

      try {
        // Validate move locally first
        const testGame = new Chess(state.game.fen());
        console.log(`🧪 Testing move: ${selectedSquare} → ${square} on FEN: ${state.game.fen()}`);
        
        const moveResult = testGame.move({ from: selectedSquare, to: square });

        if (moveResult) {
          // Valid move - proceed
          const moveString = selectedSquare + square;
          console.log(`✅ Valid move: ${moveString}`, moveResult);
          
          // Double-check the move is still valid on the current game state
          const finalCheck = new Chess(state.game.fen());
          const finalResult = finalCheck.move({ from: selectedSquare, to: square });
          
          if (finalResult) {
            // Clear selection immediately
            setSelectedSquare(null);
            setPossibleMoves([]);
            
            // Make the move through context
            actions.makeMove(moveString).then(result => {
              console.log(`🎯 Move result:`, result);
            }).catch(error => {
              console.error('❌ Move error:', error);
            });
          } else {
            console.error(`❌ Move became invalid between validation and execution: ${moveString}`);
            setSelectedSquare(null);
            setPossibleMoves([]);
          }
        } else {
          console.log(`❌ Invalid move: ${selectedSquare} → ${square}`);
          console.log(`📋 Available moves:`, testGame.moves());
          
          // Try to select the destination square if it has a piece of current player
          const piece = state.game.get(square);
          if (piece && piece.color === state.game.turn()) {
            console.log(`🔄 Selecting destination piece: ${piece.type} at ${square}`);
            setSelectedSquare(square);
            const moves = state.game.moves({ square, verbose: true });
            setPossibleMoves(moves.map(move => move.to));
          } else {
            console.log(`🚫 Clearing selection`);
            setSelectedSquare(null);
            setPossibleMoves([]);
          }
        }
      } catch (error) {
        console.error('❌ Error validating move:', error);
        setSelectedSquare(null);
        setPossibleMoves([]);
      }
    } else {
      // Selecting a piece
      const piece = state.game.get(square);
      console.log(`🔍 Piece at ${square}:`, piece);
      
      if (piece && piece.color === state.game.turn()) {
        console.log(`✅ Selecting ${piece.type} at ${square}`);
        setSelectedSquare(square);
        
        // Get legal moves for this piece
        const moves = state.game.moves({ square, verbose: true });
        setPossibleMoves(moves.map(move => move.to));
        console.log(`📋 Legal moves:`, moves.map(m => m.to));
      } else {
        console.log(`❌ Cannot select ${square} - no piece or wrong color`);
        setSelectedSquare(null);
        setPossibleMoves([]);
      }
    }
  };

  const renderSquare = (piece, row, col) => {
    // Calculate the actual chess square notation (always from white's perspective)
    const square = String.fromCharCode(97 + col) + (8 - row);
    
    const isLight = (row + col) % 2 === 0;
    const isSelected = selectedSquare === square;
    const isPossibleMove = possibleMoves.includes(square);
    
    // Check if this square was part of the last move
    const lastMoveObj = state.moveHistory.length > 0 ? state.moveHistory[state.moveHistory.length - 1] : null;
    const isLastMove = lastMoveObj && (lastMoveObj.from === square || lastMoveObj.to === square);

    return (
      <TouchableOpacity
        key={`${row}-${col}`}
        style={[
          styles.square,
          { width: SQUARE_SIZE, height: SQUARE_SIZE },
          isLight ? styles.lightSquare : styles.darkSquare,
          isSelected && styles.selectedSquare,
          isPossibleMove && styles.possibleMoveSquare,
          isLastMove && styles.lastMoveSquare,
        ]}
        onPress={() => {
          console.log(`🔥 TouchableOpacity pressed for square ${row},${col} = ${square}`);
          handleSquarePress(row, col);
        }}
      >
        <Text style={[
          styles.piece,
          { fontSize: SQUARE_SIZE * 0.6 },
          piece && piece.color === 'w' ? styles.whitePiece : styles.blackPiece,
          isSelected && styles.selectedPiece,
        ]}>
          {piece ? PIECE_SYMBOLS[piece.color === 'w' ? piece.type.toUpperCase() : piece.type] : ''}
        </Text>
        {isPossibleMove && !piece && (
          <View style={[
            styles.moveIndicator,
            {
              width: SQUARE_SIZE * 0.3,
              height: SQUARE_SIZE * 0.3,
              borderRadius: SQUARE_SIZE * 0.15,
            }
          ]} />
        )}
        {isPossibleMove && piece && (
          <View style={[
            styles.captureIndicator,
            {
              width: SQUARE_SIZE * 0.9,
              height: SQUARE_SIZE * 0.9,
              borderRadius: SQUARE_SIZE * 0.45,
            }
          ]} />
        )}
      </TouchableOpacity>
    );
  };

  if (!state.currentPuzzle || state.loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>
          {state.loading ? 'Loading puzzle...' :
           state.error ? `Error: ${state.error}` :
           'No puzzle loaded'}
        </Text>
        {state.error && (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => actions.loadPuzzle()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        )}
        <Text style={styles.debugText}>
          Game FEN: {state.game ? state.game.fen() : 'No game loaded'}
        </Text>
        <Text style={styles.debugText}>
          Current Puzzle: {state.currentPuzzle ? 'Loaded' : 'None'}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Puzzle Question - Fixed at top */}
      {state.currentPuzzle && (
        <View style={styles.questionContainer}>
          <Text style={styles.questionText}>
            {state.currentPuzzle.description || 'Find the best move in this position.'}
          </Text>
        </View>
      )}

      {/* Puzzle Info Bar */}
      <View style={styles.infoBar}>
        <Text style={styles.puzzleInfo}>
          {state.currentDifficulty?.toUpperCase() || 'MEDIUM'} • Score: {state.score} • Streak: {state.streak}
        </Text>
      </View>

      {/* Main Game Area - Horizontal Layout */}
      <View style={styles.gameArea}>
        {/* Chess Board - Left Side */}
        <View style={styles.boardSection}>
          <View style={[
            styles.board, 
            { width: BOARD_SIZE, height: BOARD_SIZE },
            engineThinking && styles.boardThinking
          ]}>
            {(boardFlipped ? [...board].reverse() : board).map((row, rowIndex) => (
              <View key={rowIndex} style={styles.row}>
                {(boardFlipped ? [...row].reverse() : row).map((piece, colIndex) =>
                  renderSquare(piece, boardFlipped ? 7 - rowIndex : rowIndex, boardFlipped ? 7 - colIndex : colIndex)
                )}
              </View>
            ))}
          </View>
          
          {/* Overlay when Stockfish is thinking */}
          {engineThinking && (
            <View style={styles.thinkingOverlay}>
              <Text style={styles.overlayText}>🤖 Stockfish</Text>
              <Text style={styles.overlaySubtext}>Calculating...</Text>
              <TouchableOpacity
                style={styles.skipButton}
                onPress={() => {
                  console.log('🚫 User skipped engine thinking');
                  setEngineThinking(false);
                  setLastMoveNotification("⏭️ Skipped engine - your turn!");
                }}
              >
                <Text style={styles.skipButtonText}>Skip</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>

        {/* Controls Panel - Right Side */}
        <View style={styles.controlPanel}>
          {/* Game Controls */}
          <View style={styles.gameControls}>
            <TouchableOpacity
              style={[styles.controlButton, !actions.canUndo() && styles.disabledButton]}
              onPress={actions.undoMove}
              disabled={!actions.canUndo()}
            >
              <Text style={styles.controlButtonText}>↶ Undo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.controlButton, !actions.canRedo() && styles.disabledButton]}
              onPress={actions.redoMove}
              disabled={!actions.canRedo()}
            >
              <Text style={styles.controlButtonText}>↷ Redo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.nextButton}
              onPress={() => actions.nextPuzzle(state.currentPuzzle?.difficulty || 'medium')}
            >
              <Text style={styles.nextButtonText}>🔄 Next Puzzle</Text>
            </TouchableOpacity>
          </View>

          {/* Board Controls */}
          <View style={styles.boardControls}>
            {/* Board Size */}
            <View style={styles.sizeControls}>
              <Text style={styles.sizeTitle}>Board Size</Text>
              <View style={styles.sizeButtonRow}>
                {Object.keys(BOARD_SIZE_OPTIONS).map((size) => (
                  <TouchableOpacity
                    key={size}
                    style={[
                      styles.sizeButton,
                      boardSize === size && styles.activeSizeButton
                    ]}
                    onPress={() => settingsActions.setBoardSize(size)}
                  >
                    <Text style={[
                      styles.sizeButtonText,
                      boardSize === size && styles.activeSizeButtonText
                    ]}>
                      {size.charAt(0).toUpperCase()}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Board Flip */}
            <View style={styles.flipControls}>
              <Text style={styles.flipTitle}>Perspective</Text>
              <TouchableOpacity
                style={styles.flipButton}
                onPress={() => setBoardFlipped(!boardFlipped)}
              >
                <Text style={styles.flipButtonText}>
                  {boardFlipped ? '⚫ Play as Black' : '⚪ Play as White'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Hint Section */}
          <TouchableOpacity
            style={styles.hintButton}
            onPress={actions.getHint}
          >
            <Text style={styles.hintButtonText}>💡 Get AI Hint</Text>
          </TouchableOpacity>

          {/* Hint Display */}
          {state.hint && (
            <View style={styles.hintDisplay}>
              <Text style={styles.hintText}>{state.hint}</Text>
            </View>
          )}

          {/* Move Feedback */}
          {state.moveResult && (
            <View style={[
              styles.feedbackContainer,
              state.moveResult.correct ? styles.correctFeedback : styles.incorrectFeedback
            ]}>
              <Text style={styles.feedbackText}>
                {state.moveResult.ai_feedback || 
                 (state.moveResult.correct 
                   ? `Excellent! +${state.moveResult.points} points` 
                   : `Try again! ${state.moveResult.points} points`
                 )
                }
              </Text>
            </View>
          )}

          {/* Move Notification */}
          {lastMoveNotification && (
            <View style={[
              styles.notificationContainer,
              lastMoveNotification.includes('✅') ? styles.correctNotification : styles.incorrectNotification
            ]}>
              <Text style={styles.notificationText}>{lastMoveNotification}</Text>
            </View>
          )}

          {/* Puzzle Status */}
          <View style={styles.statusContainer}>
            <Text style={styles.statusTitle}>Puzzle Status</Text>
            <Text style={styles.puzzleStatusText}>
              {state.currentPuzzle?.offline ? '🎮 Free Play Mode' : '🧩 Puzzle Mode'}
            </Text>
            <Text style={styles.turnText}>
              {engineThinking 
                ? '🤖 Stockfish is thinking...'
                : state.game.turn() === 'w' 
                  ? '⚪ Your turn - find the best move!'
                  : '⚫ Stockfish will respond automatically'
              }
            </Text>
            {state.game.inCheck() && !engineThinking && (
              <Text style={styles.checkText}>⚠️ Check! Find the solution</Text>
            )}
            {state.currentPuzzle?.motif && (
              <Text style={styles.motifText}>
                Motif: {state.currentPuzzle.motif}
              </Text>
            )}
          </View>

          {/* Debug Info */}
          <View style={styles.debugInfo}>
            <Text style={styles.debugText}>Selected: {selectedSquare || 'None'}</Text>
            <Text style={styles.debugText}>Legal moves: {possibleMoves.length}</Text>
            <Text style={styles.debugText}>Last move: {state.game.history().slice(-1)[0] || 'None'}</Text>
          </View>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a1a2e',
    padding: 15,
  },
  questionContainer: {
    backgroundColor: '#4A90E2',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    alignSelf: 'stretch',
  },
  questionText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 22,
  },
  infoBar: {
    backgroundColor: '#2d3748',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    marginBottom: 15,
    alignSelf: 'center',
  },
  puzzleInfo: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '500',
    textAlign: 'center',
  },
  gameArea: {
    flex: 1,
    flexDirection: 'row',
    gap: 20,
  },
  boardSection: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: {
    borderWidth: 2,
    borderColor: '#8B7355',
    borderRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 12,
    backgroundColor: '#F0D9B5',
  },
  boardThinking: {
    borderColor: '#4CAF50',
    shadowColor: '#4CAF50',
  },
  thinkingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  overlayText: {
    color: '#4CAF50',
    fontSize: 24,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  overlaySubtext: {
    color: '#ffffff',
    fontSize: 16,
    marginTop: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  skipButton: {
    backgroundColor: '#ff6b6b',
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 15,
    marginTop: 15,
  },
  skipButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  controlPanel: {
    width: 250,
    backgroundColor: '#16213e',
    borderRadius: 12,
    padding: 15,
    gap: 15,
  },
  gameControls: {
    gap: 10,
  },
  controlButton: {
    backgroundColor: '#6c5ce7',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 20,
    alignItems: 'center',
  },
  disabledButton: {
    backgroundColor: '#4a5568',
    opacity: 0.6,
  },
  controlButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  nextButton: {
    backgroundColor: '#e17055',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 20,
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  boardControls: {
    gap: 15,
  },
  sizeControls: {
    alignItems: 'center',
  },
  sizeTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  flipControls: {
    alignItems: 'center',
  },
  flipTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  flipButton: {
    backgroundColor: '#4a5568',
    paddingVertical: 10,
    paddingHorizontal: 15,
    borderRadius: 20,
    alignItems: 'center',
  },
  flipButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  sizeButtonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  sizeButton: {
    backgroundColor: '#4a5568',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    minWidth: 40,
    alignItems: 'center',
  },
  activeSizeButton: {
    backgroundColor: '#6c5ce7',
  },
  sizeButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  activeSizeButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
  },
  hintButton: {
    backgroundColor: '#00b894',
    paddingVertical: 12,
    paddingHorizontal: 15,
    borderRadius: 20,
    alignItems: 'center',
  },
  hintButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  hintDisplay: {
    backgroundColor: '#2d3748',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#00b894',
  },
  hintText: {
    color: '#ffffff',
    fontSize: 13,
    lineHeight: 18,
  },
  feedbackContainer: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 2,
  },
  correctFeedback: {
    backgroundColor: '#1a4d3a',
    borderColor: '#4CAF50',
  },
  incorrectFeedback: {
    backgroundColor: '#4d1a1a',
    borderColor: '#FF6B6B',
  },
  feedbackText: {
    color: '#ffffff',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
  statusContainer: {
    backgroundColor: '#2d3748',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
  },
  statusTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  turnText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 5,
    textAlign: 'center',
  },
  whiteTurn: {
    color: '#ffffff',
  },
  blackTurn: {
    color: '#cccccc',
  },
  checkText: {
    color: '#ff6b6b',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  moveCountText: {
    color: '#a0a0a0',
    fontSize: 14,
  },
  engineContainer: {
    backgroundColor: '#1a4d3a',
    padding: 15,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#4CAF50',
  },
  engineTitle: {
    color: '#4CAF50',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  engineText: {
    color: '#ffffff',
    fontSize: 14,
    marginBottom: 10,
  },
  thinkingIndicator: {
    alignItems: 'center',
  },
  thinkingDots: {
    color: '#4CAF50',
    fontSize: 20,
    fontWeight: 'bold',
  },
  notificationContainer: {
    backgroundColor: '#2d3748',
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#4CAF50',
  },
  notificationText: {
    color: '#ffffff',
    fontSize: 14,
    textAlign: 'center',
    fontWeight: '500',
  },
  debugInfo: {
    backgroundColor: '#2a2a2a',
    padding: 8,
    borderRadius: 6,
    marginTop: 'auto',
  },
  debugText: {
    color: '#a0a0a0',
    fontSize: 11,
    fontFamily: 'monospace',
    marginBottom: 2,
  },
  row: {
    flexDirection: 'row',
  },
  square: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  lightSquare: {
    backgroundColor: '#F0D9B5',
  },
  darkSquare: {
    backgroundColor: '#B58863',
  },
  selectedSquare: {
    backgroundColor: '#20A0FF',
    shadowColor: '#20A0FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 8,
  },
  possibleMoveSquare: {
    backgroundColor: '#646F40',
    opacity: 0.9,
  },
  lastMoveSquare: {
    backgroundColor: '#CDD26A',
    shadowColor: '#CDD26A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 6,
  },
  piece: {
    textAlign: 'center',
    fontWeight: '400',
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  whitePiece: {
    color: '#FFFFFF',
    textShadowColor: 'rgba(0, 0, 0, 0.8)',
    textShadowOffset: { width: 1.5, height: 1.5 },
    textShadowRadius: 4,
  },
  blackPiece: {
    color: '#2C2C2C',
    textShadowColor: 'rgba(255, 255, 255, 0.6)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  selectedPiece: {
    transform: [{ scale: 1.05 }],
  },
  moveIndicator: {
    position: 'absolute',
    backgroundColor: 'rgba(100, 111, 64, 0.8)',
    borderRadius: 50,
  },
  captureIndicator: {
    position: 'absolute',
    borderWidth: 4,
    borderColor: 'rgba(100, 111, 64, 0.9)',
    backgroundColor: 'transparent',
    borderRadius: 50,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 18,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 15,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ChessBoard;
