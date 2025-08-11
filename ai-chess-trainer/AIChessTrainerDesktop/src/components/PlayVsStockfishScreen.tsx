import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useGame } from '../context/GameContext';
import { useSettings } from '../context/SettingsContext';
import { apiService } from '../services/api';
import StockfishChessBoard from './StockfishChessBoard';
import type { Analysis } from '../types/analysis';

type Props = {
  onBack: () => void;
};

const PlayVsStockfishScreen: React.FC<Props> = ({ onBack }) => {
  const [selectedColor, setSelectedColor] = useState<'white' | 'black'>('white'); // Default color for the game
  const { state: gameState, actions: gameActions } = useGame();
  const { state: settingsState } = useSettings();
  const [evaluation, setEvaluation] = useState<string>("+0.0");
  const [moveQuality, setMoveQuality] = useState<any>(null);
  const [goodMoves, setGoodMoves] = useState<any[]>([]);
  const [analysisData, setAnalysisData] = useState<Analysis | null>(null); // New state for comprehensive analysis
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [showColorSelection, setShowColorSelection] = useState<boolean>(true);

  useEffect(() => {
    return () => {
      // Ensure game is ended when component unmounts or user navigates away
      gameActions.endStockfishGame();
    };
  }, []);

  const handleMove = async (move: string) => {
    if (!gameState.stockfishGame || isLoading) return;

    setIsLoading(true);
    try {
      const moveResponse = await gameActions.makeStockfishMove(gameState.stockfishGame.game_id, move);
      const newFen = moveResponse.fen; // Get the updated FEN from the response

      // After the move, fetch new evaluation, good moves, and move quality
      const [evalRes, goodMovesRes, moveQualityRes, positionAnalysisRes, positionThemesRes] = await Promise.all([
        apiService.getStockfishEvaluation(newFen),
        apiService.getGoodMoves(newFen),
        apiService.analyzeMove(newFen, move),
        apiService.analyzePosition(newFen), // New: Comprehensive position analysis
        apiService.getPositionThemes(newFen), // New: Tactical/strategic themes
      ]);
      setEvaluation(evalRes.evaluation);
      setGoodMoves(goodMovesRes.good_moves);
      setMoveQuality(moveQualityRes);
      setAnalysisData({ positionAnalysis: positionAnalysisRes, positionThemes: positionThemesRes });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert("Error", `Failed to make move or get analysis: ${message}`);
      console.error("Error in handleMove:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewGame = async (color: 'white' | 'black') => {
    setSelectedColor(color);
    setShowColorSelection(false); // Hide the modal
    setIsLoading(true);
    
    try {
      console.log(`🎮 Starting Stockfish game as ${color} with depth ${settingsState.engineDepth}`);
      await gameActions.startStockfishGame(color, settingsState.engineDepth);
      console.log('✅ Stockfish game started successfully');
    } catch (err: unknown) {
      console.error('❌ Failed to start Stockfish game:', err);
      const message = err instanceof Error ? err.message : String(err);
      Alert.alert(
        "Connection Error",
        `Failed to start game: ${message}\n\nMake sure the backend server is running on port 8081.`,
        [
          { text: "Back to Menu", onPress: onBack },
          { text: "Retry", onPress: () => handleNewGame(color) }
        ]
      );
      setShowColorSelection(true); // Show color selection again
    } finally {
      setIsLoading(false);
    }
  };



  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.backButton} onPress={() => { 
        try {
          gameActions.endStockfishGame(); 
        } catch (error) {
          console.error('Error ending game:', error);
        }
        onBack(); 
      }}>
        <Text style={styles.backButtonText}>← Back to Menu</Text>
      </TouchableOpacity>
      <Text style={styles.title}>Play vs Stockfish</Text>

      {showColorSelection ? (
        <View style={styles.colorSelectionModal}>
          <Text style={styles.modalTitle}>Choose Your Color</Text>
          <TouchableOpacity
            style={[styles.modalButton, { backgroundColor: '#6c5ce7' }]}
            onPress={() => handleNewGame('white')}
          >
            <Text style={styles.modalButtonText}>Play as White</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalButton, { backgroundColor: '#34495e' }]}
            onPress={() => handleNewGame('black')}
          >
            <Text style={styles.modalButtonText}>Play as Black</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {gameState.stockfishGame && gameState.stockfishGame.status !== "active" && (
            <Text style={styles.gameStatusText}>Game Over: {gameState.stockfishGame.status.replace(/_/g, ' ').toUpperCase()} - {gameState.stockfishGame.reason?.replace(/_/g, ' ').toUpperCase() || 'N/A'}</Text>
          )}
          {gameState.stockfishGame ? (
            <View style={styles.gameArea}>
              <View style={styles.gameInfo}>
                <Text style={styles.gameInfoText}>
                  Game ID: {gameState.stockfishGame.game_id}
                </Text>
                <Text style={styles.gameInfoText}>
                  Playing as: {selectedColor}
                </Text>
                <Text style={styles.gameInfoText}>
                  Status: {gameState.stockfishGame.status}
                </Text>
              </View>
              
              <StockfishChessBoard
                fen={gameState.stockfishGame.fen}
                onMove={handleMove}
                orientation={selectedColor}
                isLoading={isLoading}
              />
              
              <View style={styles.gameControls}>
                <TouchableOpacity 
                  style={styles.controlButton}
                  onPress={() => setShowColorSelection(true)}
                >
                  <Text style={styles.controlButtonText}>New Game</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={styles.controlButton}
                  onPress={() => gameActions.endStockfishGame()}
                >
                  <Text style={styles.controlButtonText}>End Game</Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#6c5ce7" />
              <Text style={styles.loadingText}>Starting Stockfish game...</Text>
              {isLoading && (
                <Text style={styles.loadingSubtext}>
                  Connecting to backend server...
                </Text>
              )}
            </View>
          )}
          <View style={styles.bottomControls}>
            <TouchableOpacity 
              style={styles.controlButton}
              onPress={() => gameActions.undoStockfishMove()}
            >
              <Text style={styles.controlButtonText}>↶ Undo</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.controlButton}
              onPress={() => gameActions.redoStockfishMove()}
            >
              <Text style={styles.controlButtonText}>↷ Redo</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: '#1a1a2e',
  },
  backButton: {
    padding: 10,
  },
  backButtonText: {
    color: '#6c5ce7',
    fontSize: 16,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 20,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ff6b6b',
    marginBottom: 10,
  },
  errorMessage: {
    fontSize: 16,
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 10,
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 20,
  },
  retryButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 16,
    marginTop: 10,
  },
  placeholderBoard: {
    width: 400,
    height: 400,
    backgroundColor: '#2d3748',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  placeholderText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
  placeholderSubtext: {
    color: '#a0a0a0',
    fontSize: 14,
    marginTop: 10,
    textAlign: 'center',
  },
  gameInfo: {
    backgroundColor: '#2d3748',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
  },
  gameInfoText: {
    color: '#ffffff',
    fontSize: 16,
    marginBottom: 5,
  },
  gameControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
  },
  bottomControls: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 20,
  },
  controlButton: {
    backgroundColor: '#6c5ce7',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  controlButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  loadingSubtext: {
    color: '#a0a0a0',
    fontSize: 14,
    marginTop: 10,
  },
  gameStatusText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#e74c3c',
    textAlign: 'center',
    marginBottom: 10,
  },
  gameArea: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    gap: 15,
  },

  colorSelection: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  colorSelectionText: {
    color: '#ffffff',
    fontSize: 18,
    marginRight: 10,
    alignSelf: 'center',
  },
  colorButton: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 5,
    backgroundColor: '#3a3a5e',
    marginHorizontal: 5,
  },
  selectedColorButton: {
    backgroundColor: '#6c5ce7',
  },
  colorButtonText: {
    color: '#ffffff',
    fontSize: 16,
  },
  colorSelectionModal: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    ...StyleSheet.absoluteFillObject,
  },
  modalTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 30,
  },
  modalButton: {
    paddingVertical: 15,
    paddingHorizontal: 40,
    borderRadius: 10,
    marginBottom: 15,
    minWidth: 200,
    alignItems: 'center',
  },
  modalButtonText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
  },
});

export default PlayVsStockfishScreen;
