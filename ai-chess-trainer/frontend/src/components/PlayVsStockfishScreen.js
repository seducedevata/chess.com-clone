import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useGame } from '../context/GameContext';
import { api } from '../services/api';
import AIAnalysisPanel from './AIAnalysisPanel';
import AICoach from './AICoach';
import EvaluationBar from './EvaluationBar';
import MoveQualityPanel from './MoveQualityPanel';
import StockfishChessBoard from './StockfishChessBoard';
import { Chess } from 'chess.js';
import { createAnalysisService } from '../services/analysisService';
// import '../styles/chessboard.css';

const PlayVsStockfishScreen = ({ onBack }) => {
  const [selectedColor, setSelectedColor] = useState('white');
  const { state: gameState, actions: gameActions } = useGame();
  const [evaluation, setEvaluation] = useState("+0.0");
  const [moveQuality, setMoveQuality] = useState(null);
  const [goodMoves, setGoodMoves] = useState([]);
  const [analysisData, setAnalysisData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showColorSelection, setShowColorSelection] = useState(true);
  const [gameStatus, setGameStatus] = useState('waiting');
  const [lastMoveNotification, setLastMoveNotification] = useState(null);

  // Local chess.js for undo/redo and PGN/FEN tracking
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState('start');
  // FEN currently shown on the board (can diverge from backend after local undo)
  const [displayFen, setDisplayFen] = useState('start');
  const [past, setPast] = useState([]);   // verbose moves
  const [future, setFuture] = useState([]); // verbose moves
  // When user performs undo locally without backend support, we enter a local history mode
  const [localHistoryActive, setLocalHistoryActive] = useState(false);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (gameState.stockfishGame?.game_id) {
        gameActions.endStockfishGame();
      }
    };
  }, []);

  // Local Stockfish analysis service
  const analysisRef = useRef(null);
  useEffect(() => {
    analysisRef.current = createAnalysisService({ depth: 16, debounceMs: 300 });
    const off = analysisRef.current.on((evt) => {
      if (evt.type === 'info' || evt.type === 'result') {
        // Update evaluation bar display string
        if (evt?.evaluation?.display) {
          setEvaluation(evt.evaluation.display);
        }
        // Optionally, stash best line/eval in analysisData for coach
        if (evt?.info) {
          setAnalysisData((prev) => ({
            ...(prev || {}),
            positionAnalysis: {
              ...(prev?.positionAnalysis || {}),
              evaluation: evt.evaluation?.display,
              best_move: evt.bestmove || prev?.positionAnalysis?.best_move,
              variations: evt.info?.pv ? [evt.info.pv] : (prev?.positionAnalysis?.variations || [])
            }
          }));
        }
      }
    });
    return () => {
      try { off && off(); } catch {}
      try { analysisRef.current?.dispose(); } catch {}
    };
  }, []);

  // Keep local chess in sync with backend FEN when present
  useEffect(() => {
    if (gameState.stockfishGame?.fen) {
      try {
        const current = chessRef.current.fen();
        if (current !== gameState.stockfishGame.fen) {
          chessRef.current = new Chess(gameState.stockfishGame.fen);
          setFen(gameState.stockfishGame.fen);
    // Only update displayFen if not in a local history divergence
    setDisplayFen((prev) => localHistoryActive ? prev : gameState.stockfishGame.fen);
          setFuture([]); // clear future on external change
        }
      } catch (e) {
        console.error('Failed to sync local chess with backend FEN:', e);
      }
    }
  }, [gameState.stockfishGame?.fen, localHistoryActive]);

  // Trigger engine analysis on any position change
  useEffect(() => {
    const currentFen = gameState.stockfishGame?.fen || fen;
    if (currentFen && analysisRef.current) {
      analysisRef.current.analyzeFen(currentFen);
    }
  }, [gameState.stockfishGame?.fen, fen]);

  const pushPast = (moveVerbose) => {
    setPast((p) => [...p, moveVerbose]);
    setFuture([]); // new branching clears future
  };

  const handleMove = async (uciMove) => {
    if (!gameState.stockfishGame || isLoading) return;
    if (localHistoryActive) {
      console.warn('[Move] Cannot make new move while in local undo state (desynced from engine). Revert or redo moves first.');
      return;
    }

    // Apply to local chess first for responsiveness
    let fenAfterPlayer;
    try {
      const from = uciMove.slice(0, 2);
      const to = uciMove.slice(2, 4);
      const promotion = uciMove[4];
      const verbose = chessRef.current.move({ from, to, promotion: promotion || 'q' });
      if (!verbose) {
        console.debug('Local move rejected:', uciMove);
        return;
      }
      pushPast(verbose);
      fenAfterPlayer = chessRef.current.fen();
      setFen(fenAfterPlayer);
      setDisplayFen(fenAfterPlayer);
    } catch (e) {
      console.error('Local move failed:', e);
      return;
    }

    setIsLoading(true);
    try {
      console.log('🎯 Making move to backend:', uciMove);
      const moveResponse = await gameActions.makeStockfishMove(gameState.stockfishGame.game_id, uciMove);
      const backendFen = moveResponse.fen;

      if (!backendFen) {
        console.warn('[Move] Backend returned no FEN');
      } else if (backendFen === fenAfterPlayer) {
        // No engine reply yet (maybe waiting or game over)
        // keep as is
      } else {
        // Attempt to infer engine reply instead of wholesale replacement
        const temp = new Chess(fenAfterPlayer);
        const legal = temp.moves({ verbose: true });
        let matching = [];
        for (const mv of legal) {
          temp.move(mv);
          if (temp.fen() === backendFen) matching.push(mv);
          // revert
          temp.undo();
          if (matching.length > 1) break; // ambiguous
        }
        if (matching.length === 1) {
          // Apply engine move to our live game so history is retained
            const engineMoveVerbose = chessRef.current.move(matching[0]);
            if (engineMoveVerbose) {
              pushPast(engineMoveVerbose);
              setFen(chessRef.current.fen());
              setDisplayFen(chessRef.current.fen());
              setFuture([]); // engine reply breaks redo stack
              console.debug('[Engine] Inferred engine move:', engineMoveVerbose.san, matching[0]);
            } else {
              console.warn('[Engine] Failed to apply inferred engine move; falling back to replace.');
              chessRef.current = new Chess(backendFen);
              setFen(backendFen);
              setDisplayFen(backendFen);
              setFuture([]);
            }
        } else {
          // Fallback: replace position (history for earlier moves remains but this ply pair lost granularity)
          console.debug('[Engine] Could not uniquely infer engine move (matches:', matching.length, '). Replacing game state.');
          chessRef.current = new Chess(backendFen);
          setFen(backendFen);
          setDisplayFen(backendFen);
          setFuture([]);
        }
      }

      // Fallback evaluations via backend for now
      const [evalRes, goodMovesRes, moveQualityRes, positionAnalysisRes] = await Promise.all([
        api.evaluatePosition(backendFen).catch(() => ({ evaluation: "Unknown" })),
        api.getGoodMoves?.(backendFen).catch(() => ({ good_moves: [] })) || Promise.resolve({ good_moves: [] }),
        api.analyzeMove?.(backendFen, uciMove).catch(() => null) || Promise.resolve(null),
        api.analyzePosition?.(backendFen).catch(() => null) || Promise.resolve(null),
      ]);

      setEvaluation(evalRes.evaluation || "0.0");
      setGoodMoves(goodMovesRes.good_moves || []);
      setMoveQuality(moveQualityRes);
      setAnalysisData(positionAnalysisRes);

      if (moveQualityRes && moveQualityRes.move_quality) {
        setLastMoveNotification({
          quality: moveQualityRes.move_quality,
          move: uciMove,
          timestamp: Date.now()
        });
        setTimeout(() => setLastMoveNotification(null), 4000);
      }

      if (moveResponse.status && moveResponse.status !== 'active') {
        setGameStatus(moveResponse.status);
      } else {
        setGameStatus('active');
      }
    } catch (error) {
      console.error("❌ Error in handleMove:", error);
      alert(`Failed to make move: ${error.message}`);
    } finally {
      setIsLoading(false);
    }
  };

  const handleUndo = useCallback(() => {
    if (isLoading) return;
    let undone = chessRef.current.undo();
    if (!undone) return;
    setFuture((f) => [...f, undone]);
    setPast((p) => p.slice(0, -1));
    // If the move we just undid was the engine's move (i.e., not the player's color), also undo player's move for convenience
    const playerColor = selectedColor === 'white' ? 'w' : 'b';
    if (undone.color !== playerColor) {
      const undonePlayer = chessRef.current.undo();
      if (undonePlayer) {
        setFuture((f) => [...f, undonePlayer]);
        setPast((p) => p.slice(0, -1));
        console.debug('[Undo] Also undid player move for full pair');
      }
    }
    setFen(chessRef.current.fen());
    setDisplayFen(chessRef.current.fen());
    setLocalHistoryActive(true);
    console.debug('[Undo] Current FEN after undo:', chessRef.current.fen());
  }, [isLoading, selectedColor]);

  const handleRedo = useCallback(() => {
    if (isLoading || future.length === 0) return;
    const next = future[future.length - 1];
    const moved = chessRef.current.move({
      from: next.from,
      to: next.to,
      promotion: next.promotion || 'q'
    });
    if (moved) {
      setFuture((f) => f.slice(0, -1));
      setPast((p) => [...p, moved]);
      setFen(chessRef.current.fen());
      setDisplayFen(chessRef.current.fen());
      console.debug('[Redo] Redid move:', moved);
      if (future.length - 1 === 0) {
        // No more divergence from backend once redo stack cleared, resync to backend fen if available
        setLocalHistoryActive(false);
        if (gameState.stockfishGame?.fen && gameState.stockfishGame.fen !== chessRef.current.fen()) {
          // Force sync to backend authoritative line
          chessRef.current = new Chess(gameState.stockfishGame.fen);
          setFen(gameState.stockfishGame.fen);
          setDisplayFen(gameState.stockfishGame.fen);
          console.debug('[Redo] Resynced to backend FEN after clearing history divergence');
        }
      }
    }
  }, [future, isLoading, gameState.stockfishGame?.fen]);

  const canUndo = past.length > 0;
  const canRedo = future.length > 0;
  const canResume = localHistoryActive && !!gameState.stockfishGame?.game_id;

  const handleNewGame = async (color) => {
    setSelectedColor(color);
    setShowColorSelection(false);
    setIsLoading(true);
    setGameStatus('starting');

    try {
      console.log(`🎮 Starting Stockfish game as ${color}`);
      await gameActions.startStockfishGame(color, 15); // Default depth
      // Reset local state
      chessRef.current = new Chess();
      setFen('start');
  setDisplayFen('start');
      setPast([]);
      setFuture([]);
  setLocalHistoryActive(false);
      setGameStatus('active');
      console.log('✅ Stockfish game started successfully');
    } catch (error) {
      console.error('❌ Failed to start Stockfish game:', error);
      const shouldRetry = window.confirm(
        `Failed to start game: ${error.message}\n\nMake sure the backend server is running on port 8081.\n\nClick OK to retry, Cancel to go back to menu.`
      );

      if (shouldRetry) {
        handleNewGame(color);
      } else {
        onBack();
      }
      setShowColorSelection(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEndGame = async () => {
    try {
      await gameActions.endStockfishGame();
      setShowColorSelection(true);
      setGameStatus('waiting');
      chessRef.current = new Chess();
      setFen('start');
  setDisplayFen('start');
      setPast([]);
      setFuture([]);
  setLocalHistoryActive(false);
    } catch (error) {
      console.error('Error ending game:', error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 p-2 sm:p-4 lg:p-6">
      <div className="max-w-[1600px] mx-auto h-full">
        {/* Header - Desktop Only */}
        <div className="hidden lg:flex items-center justify-between mb-4">
          <button
            onClick={() => {
              handleEndGame();
              onBack();
            }}
            className="flex items-center space-x-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
          >
            <span>←</span>
            <span>Back to Menu</span>
          </button>
          <h1 className="text-4xl font-bold text-white">Play vs Stockfish</h1>
          <div className="w-32"></div> {/* Spacer for balance */}
        </div>

        <div className="flex flex-col lg:flex-row gap-4 h-full">
          {/* Header */}
          <div className="lg:hidden flex items-center justify-between mb-4">
            <button
              onClick={() => {
                handleEndGame();
                onBack();
              }}
              className="flex items-center space-x-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
            >
              <span>←</span>
              <span>Back to Menu</span>
            </button>
            <h1 className="text-2xl font-bold text-white">Play vs Stockfish</h1>
            <div className="w-20"></div> {/* Spacer for balance */}
          </div>

          <AnimatePresence mode="wait">
            {showColorSelection ? (
              <motion.div
                key="color-selection"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="flex-1 flex items-center justify-center min-h-[600px]"
              >
                <div className="bg-slate-800/50 backdrop-blur-sm rounded-2xl p-12 shadow-2xl text-center">
                  <h2 className="text-3xl font-bold text-white mb-8">Choose Your Color</h2>
                  <div className="space-y-4">
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleNewGame('white')}
                      className="w-64 py-4 bg-blue-600 hover:bg-blue-700 text-white text-xl font-semibold rounded-lg transition-colors"
                    >
                      ♔ Play as White
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.05 }}
                      whileTap={{ scale: 0.95 }}
                      onClick={() => handleNewGame('black')}
                      className="w-64 py-4 bg-slate-700 hover:bg-slate-600 text-white text-xl font-semibold rounded-lg transition-colors"
                    >
                      ♚ Play as Black
                    </motion.button>
                  </div>
                </div>
              </motion.div>
            ) : (
              <>
                {/* Left Sidebar - Game Info */}
                <div className="lg:w-72 xl:w-80 flex-shrink-0 space-y-3">
                  <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-3">
                    <h3 className="text-lg font-semibold text-white mb-2">Game Info</h3>
                    <div className="space-y-1 text-sm">
                      <div className="text-gray-300 flex justify-between">
                        <span className="font-medium">Game ID:</span>
                        <span className="text-white text-xs font-mono truncate ml-2">
                          {gameState.stockfishGame?.game_id?.slice(-8) || 'N/A'}
                        </span>
                      </div>
                      <div className="text-gray-300 flex justify-between">
                        <span className="font-medium">Playing as:</span>
                        <span className="text-white capitalize">{selectedColor}</span>
                      </div>
                      <div className="text-gray-300 flex justify-between">
                        <span className="font-medium">Status:</span>
                        <span className="text-white capitalize">{gameStatus.replace(/_/g, ' ')}</span>
                      </div>
                    </div>
                  </div>

                  {/* Evaluation Bar */}
                  <EvaluationBar evaluation={evaluation} />

                  {/* Move Quality */}
                  {moveQuality && <MoveQualityPanel moveQuality={moveQuality} />}

                  {/* Game Controls */}
                  <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-3">
                    <h3 className="text-lg font-semibold text-white mb-2">Game Controls</h3>
                    <div className="space-y-2">
                      <button
                        onClick={() => setShowColorSelection(true)}
                        className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
                      >
                        🆕 New Game
                      </button>
                      <button
                        onClick={handleEndGame}
                        className="w-full py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm"
                      >
                        🏃 End Game
                      </button>
                    </div>
                  </div>
                </div>

                {/* Center - Chess Board */}
                <div className="flex-1 flex flex-col items-center justify-center min-h-[500px] lg:min-h-0">
                  {gameState.stockfishGame ? (
                    <div className="relative w-full h-full flex flex-col items-center justify-center">
                      <StockfishChessBoard
                        fen={displayFen}
                        onMove={handleMove}
                        orientation={selectedColor}
                        isLoading={isLoading || localHistoryActive}
                        lastMoveEvaluation={moveQuality}
                        gameStatus={gameStatus}
                      />

                      {/* Quick Action Buttons Below Board */}
                      <div className="flex items-center justify-center space-x-4 mt-4">
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleUndo}
                          disabled={!canUndo || isLoading}
                          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded-lg transition-colors text-sm font-medium"
                        >
                          <span>↶</span>
                          <span>Undo Move</span>
                        </motion.button>

                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={handleRedo}
                          disabled={!canRedo || isLoading}
                          className="flex items-center space-x-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 text-white rounded-lg transition-colors text-sm font-medium"
                        >
                          <span>↷</span>
                          <span>Redo Move</span>
                        </motion.button>
                        {localHistoryActive && (
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={() => {
                              // Re-sync to backend authoritative position discarding local divergence
                              if (gameState.stockfishGame?.fen) {
                                chessRef.current = new Chess(gameState.stockfishGame.fen);
                                setFen(gameState.stockfishGame.fen);
                                setDisplayFen(gameState.stockfishGame.fen);
                              }
                              setFuture([]);
                              setPast([]); // optional: could reconstruct from backend moves list if available
                              setLocalHistoryActive(false);
                              console.debug('[Revert] Discarded local undo history and resynced to backend');
                            }}
                            className="flex items-center space-x-2 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg transition-colors text-sm font-medium"
                          >
                            <span>⟳</span>
                            <span>Revert</span>
                          </motion.button>
                        )}
                        {canResume && (
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            onClick={async () => {
                              try {
                                const currentFen = chessRef.current.fen();
                                console.debug('[Resume] Overriding backend position with local FEN', currentFen);
                                const resp = await gameActions.overrideStockfishPosition(gameState.stockfishGame.game_id, currentFen);
                                setLocalHistoryActive(false);
                                // Align backend fen with local
                                setFen(resp.fen);
                                setDisplayFen(resp.fen);
                                console.debug('[Resume] Engine position overridden successfully');
                              } catch (e) {
                                console.error('Failed to resume engine from local position', e);
                                let msg = e.message || 'Unknown error';
                                if (msg.includes('404')) {
                                  msg += '\nEndpoint /stockfish_game/override_position not found. Did you restart the backend after adding the endpoint?';
                                }
                                alert('Failed to resume engine: ' + msg);
                              }
                            }}
                            className="flex items-center space-x-2 px-4 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg transition-colors text-sm font-medium"
                          >
                            <span>▶</span>
                            <span>Resume Engine Here</span>
                          </motion.button>
                        )}
                      </div>
                      {localHistoryActive && (
                        <div className="mt-2 text-xs text-amber-300 text-center max-w-sm">
                          You are viewing a local undone position. Redo moves, Revert to engine state, or Resume Engine Here to continue from this custom position.
                        </div>
                      )}

                      {/* Game Status Overlay */}
                      {gameStatus !== 'active' && gameStatus !== 'waiting' && (
                        <div className="absolute inset-0 bg-black/80 backdrop-blur-sm rounded-xl flex items-center justify-center">
                          <div className="text-center">
                            <h3 className="text-2xl font-bold text-white mb-2">Game Over</h3>
                            <p className="text-lg text-gray-300 capitalize">
                              {gameStatus.replace(/_/g, ' ')}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-center min-h-[600px]">
                      <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
                        <p className="text-white text-lg">Starting Stockfish game...</p>
                        <p className="text-gray-400 text-sm mt-2">Connecting to backend server...</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Right Sidebar - Analysis */}
                <div className="lg:w-72 xl:w-80 flex-shrink-0 space-y-3">
                  {/* AI Coach */}
                  <AICoach
                    fen={gameState.stockfishGame?.fen || fen}
                    evaluation={evaluation}
                    gameStatus={gameStatus}
                    analysisData={analysisData}
                  />

                  {analysisData && <AIAnalysisPanel analysisData={analysisData} />}

                  {/* Good Moves */}
                  {goodMoves.length > 0 && (
                    <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-3">
                      <h3 className="text-lg font-semibold text-white mb-2">Good Moves</h3>
                      <div className="space-y-1">
                        {goodMoves.slice(0, 5).map((move, index) => (
                          <div key={index} className="flex justify-between text-sm">
                            <span className="text-white font-mono">{move.san || move.move}</span>
                            <span className="text-gray-400">{move.evaluation_cp || 0} cp</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};

export default PlayVsStockfishScreen;
