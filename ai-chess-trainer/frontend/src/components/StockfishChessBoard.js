import { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
// Robust import to handle default vs named export differences across react-chessboard versions
import { Chessboard as BoardComponent } from 'react-chessboard';

 // Using named Chessboard export from react-chessboard v4+

const initialFen = 'start';

const StockfishChessBoard = ({
  fen: externalFen,
  onMove,
  orientation = 'white',
  isLoading = false,
  gameStatus,
  lastMoveEvaluation,
  showThinkingIndicator = true,   // non-blocking indicator instead of white overlay
  disableOverlayWhileThinking = true // keep for future if we ever want blocking overlay back
}) => {
  // Single source of truth: chess.js
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(externalFen || initialFen);
  const [selectedSquare, setSelectedSquare] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [isGameOver, setIsGameOver] = useState(false);

  // Sync internal state from parent FEN
  useEffect(() => {
    if (!externalFen) return;
    try {
      if (chessRef.current.fen() !== externalFen) {
        chessRef.current = new Chess(externalFen);
        setFen(externalFen);
        setSelectedSquare(null);
        setLegalMoves([]);
        setIsGameOver(chessRef.current.isGameOver());
        console.debug('[Board] Sync from parent FEN:', externalFen);
      }
    } catch (e) {
      console.error('[Board] Failed to sync external FEN:', e);
    }
  }, [externalFen]);

  // Invariant check
  useEffect(() => {
    if (fen !== chessRef.current.fen()) {
      console.warn('[Invariant] UI FEN != chess FEN', { ui: fen, engine: chessRef.current.fen() });
    }
  }, [fen]);

  const computeLegalMoves = (square) => {
    try {
      return chessRef.current.moves({ square, verbose: true }) || [];
    } catch {
      return [];
    }
  };

  const handleSquareClick = (square) => {
    if (isGameOver || isLoading) return;

    if (!selectedSquare) {
      const piece = chessRef.current.get(square);
      const turn = chessRef.current.turn();
      if (!piece || piece.color !== turn) {
        setSelectedSquare(null);
        setLegalMoves([]);
        return;
      }
      setSelectedSquare(square);
      setLegalMoves(computeLegalMoves(square));
      return;
    }

    if (selectedSquare === square) {
      setSelectedSquare(null);
      setLegalMoves([]);
      return;
    }

    const move = { from: selectedSquare, to: square, promotion: 'q' };
    const result = chessRef.current.move(move);
    if (result) {
      const nextFen = chessRef.current.fen();
      setFen(nextFen);
      setSelectedSquare(null);
      setLegalMoves([]);
      setIsGameOver(chessRef.current.isGameOver());
      console.debug('[Board] Click move:', result);
      const uci = move.from + move.to + (result.promotion ? result.promotion : '');
      onMove && onMove(uci);
    } else {
      const piece = chessRef.current.get(square);
      const turn = chessRef.current.turn();
      if (piece && piece.color === turn) {
        setSelectedSquare(square);
        setLegalMoves(computeLegalMoves(square));
      } else {
        console.debug('[Board] Illegal click move', move);
      }
    }
  };

  const handlePieceDrop = (sourceSquare, targetSquare) => {
    if (isGameOver || isLoading) return false;
    const move = { from: sourceSquare, to: targetSquare, promotion: 'q' };
    const result = chessRef.current.move(move);
    if (result) {
      const nextFen = chessRef.current.fen();
      setFen(nextFen);
      setSelectedSquare(null);
      setLegalMoves([]);
      setIsGameOver(chessRef.current.isGameOver());
      console.debug('[Board] Drag move:', result);
      const uci = move.from + move.to + (result.promotion ? result.promotion : '');
      onMove && onMove(uci);
      return true;
    }
    return false;
  };

  const customSquareStyles = useMemo(() => {
    const styles = {};
    if (selectedSquare) {
      styles[selectedSquare] = {
        background: 'rgba(255, 255, 0, 0.6)',
        boxShadow: 'inset 0 0 0 3px #ffc107'
      };
    }
    legalMoves.forEach((m) => {
      styles[m.to] = {
        background: 'radial-gradient(circle, rgba(40,167,69,0.7) 25%, transparent 25%)',
        borderRadius: '50%'
      };
    });
    return styles;
  }, [selectedSquare, legalMoves]);

  if (!BoardComponent) {
    console.error('react-chessboard component could not be resolved. Check version/exports.');
    return <div style={{ color: 'red' }}>Board failed to load</div>;
  }

  return (
    <div className="chess-board-container" style={{ position: 'relative' }}>
      {/* Non-blocking tiny thinking indicator (top-right corner) */}
      {isLoading && showThinkingIndicator && (
        <div
          style={{
            position: 'absolute',
            top: 6,
            right: 6,
            zIndex: 3,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 11,
            fontFamily: 'system-ui, sans-serif',
            color: '#e2e8f0',
            background: 'rgba(15,23,42,0.55)',
            padding: '4px 8px',
            borderRadius: 8,
            backdropFilter: 'blur(4px)'
          }}
        >
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: 'conic-gradient(from 0deg, #34d399, #10b981, #34d399)',
              position: 'relative',
              animation: 'spin 1s linear infinite'
            }}
          />
          <span>Thinking...</span>
        </div>
      )}
      <BoardComponent
        position={fen}
        onSquareClick={handleSquareClick}
        onPieceDrop={handlePieceDrop}
        boardOrientation={orientation}
        arePiecesDraggable={!isLoading && !isGameOver}
        customSquareStyles={customSquareStyles}
        animationDuration={160}
        autoPromoteToQueen
        boardWidth={400}
      />
      {lastMoveEvaluation ? (
        <div style={{ marginTop: 8, textAlign: 'center', color: '#cbd5e1', fontSize: 12 }}>
          {lastMoveEvaluation?.move_quality ? `Last move: ${lastMoveEvaluation.move_quality}` : ''}
        </div>
      ) : null}
      {isGameOver ? (
        <div style={{ marginTop: 4, textAlign: 'center', color: '#fca5a5', fontSize: 12 }}>
          Game over
        </div>
      ) : null}
      {/* Inline keyframes for spinner if no global CSS */}
      <style>{`@keyframes spin {from {transform: rotate(0deg);} to {transform: rotate(360deg);} }`}</style>
    </div>
  );
};

export default StockfishChessBoard;
