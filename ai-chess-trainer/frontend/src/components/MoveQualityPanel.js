
import { motion } from 'framer-motion';

const MoveQualityPanel = ({ moveQuality }) => {
  if (!moveQuality) return null;

  const getQualityColor = (quality) => {
    const q = quality?.toLowerCase() || '';
    if (q.includes('best') || q.includes('excellent')) return 'text-green-400 bg-green-900/30 border-green-500/40';
    if (q.includes('good')) return 'text-blue-400 bg-blue-900/30 border-blue-500/40';
    if (q.includes('inaccuracy')) return 'text-yellow-400 bg-yellow-900/30 border-yellow-500/40';
    if (q.includes('mistake')) return 'text-orange-400 bg-orange-900/30 border-orange-500/40';
    if (q.includes('blunder')) return 'text-red-400 bg-red-900/30 border-red-500/40';
    return 'text-gray-400 bg-gray-900/30 border-gray-500/40';
  };

  const getQualityIcon = (quality) => {
    const q = quality?.toLowerCase() || '';
    if (q.includes('best') || q.includes('excellent')) return '✓✓';
    if (q.includes('good')) return '✓';
    if (q.includes('inaccuracy')) return '?!';
    if (q.includes('mistake')) return '?';
    if (q.includes('blunder')) return '??';
    return '•';
  };

  const getQualityEmoji = (quality) => {
    const q = quality?.toLowerCase() || '';
    if (q.includes('best') || q.includes('excellent')) return '🎯';
    if (q.includes('good')) return '👍';
    if (q.includes('inaccuracy')) return '⚠️';
    if (q.includes('mistake')) return '❌';
    if (q.includes('blunder')) return '💥';
    return '🤔';
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4 border border-slate-600/30"
    >
      <h3 className="text-lg font-semibold text-white mb-3 flex items-center">
        📊 Move Analysis
      </h3>
      
      <div className={`p-4 rounded-lg border ${getQualityColor(moveQuality.move_quality || moveQuality.quality)}`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center space-x-2">
            <span className="text-2xl">
              {getQualityEmoji(moveQuality.move_quality || moveQuality.quality)}
            </span>
            <div>
              <span className="font-bold text-lg">
                {getQualityIcon(moveQuality.move_quality || moveQuality.quality)} {moveQuality.move_quality || moveQuality.quality || 'Unknown'}
              </span>
              {moveQuality.centipawn_loss !== undefined && (
                <div className="text-sm opacity-75">
                  Accuracy loss: {moveQuality.centipawn_loss} centipawns
                </div>
              )}
            </div>
          </div>
        </div>
        
        <div className="space-y-2 text-sm">
          {moveQuality.player_move && (
            <div className="flex justify-between">
              <span className="opacity-75">Your move:</span>
              <span className="font-mono font-bold">{moveQuality.player_move}</span>
            </div>
          )}
          
          {moveQuality.best_move && moveQuality.best_move !== moveQuality.player_move && (
            <div className="flex justify-between">
              <span className="opacity-75">Engine's choice:</span>
              <span className="font-mono font-bold text-green-400">{moveQuality.best_move}</span>
            </div>
          )}

          {moveQuality.evaluation_before !== undefined && moveQuality.evaluation_after !== undefined && (
            <div className="flex justify-between">
              <span className="opacity-75">Position change:</span>
              <span className="font-mono">
                {moveQuality.evaluation_before} → {moveQuality.evaluation_after}
              </span>
            </div>
          )}
        </div>

        {/* Quick tip based on move quality */}
        <div className="mt-3 p-2 bg-slate-700/50 rounded text-xs">
          {moveQuality.move_quality?.toLowerCase().includes('excellent') && "🎯 Perfect! This was the best move available."}
          {moveQuality.move_quality?.toLowerCase().includes('good') && "👍 Solid choice! This move maintains your position."}
          {moveQuality.move_quality?.toLowerCase().includes('inaccuracy') && "⚠️ Small slip. Consider looking for more active moves."}
          {moveQuality.move_quality?.toLowerCase().includes('mistake') && "❌ This weakens your position. Review tactical opportunities."}
          {moveQuality.move_quality?.toLowerCase().includes('blunder') && "💥 Critical error! This move loses significant material or position."}
        </div>
      </div>
    </motion.div>
  );
};

export default MoveQualityPanel;
