
const AIAnalysisPanel = ({ analysisData }) => {
  if (!analysisData) return null;

  const { positionAnalysis, positionThemes } = analysisData;

  return (
    <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4">
      <h3 className="text-lg font-semibold text-white mb-3">AI Analysis</h3>
      
      {/* Position Analysis */}
      {positionAnalysis && (
        <div className="mb-4">
          <h4 className="text-sm font-semibold text-gray-300 mb-2">Position Evaluation</h4>
          <div className="space-y-2 text-sm">
            {positionAnalysis.best_move && (
              <div className="flex justify-between">
                <span className="text-gray-400">Best move:</span>
                <span className="text-white font-mono">{positionAnalysis.best_move}</span>
              </div>
            )}
            {positionAnalysis.evaluation && (
              <div className="flex justify-between">
                <span className="text-gray-400">Evaluation:</span>
                <span className="text-white">{positionAnalysis.evaluation}</span>
              </div>
            )}
            {positionAnalysis.move_type && (
              <div className="flex justify-between">
                <span className="text-gray-400">Move type:</span>
                <span className="text-white capitalize">{positionAnalysis.move_type.replace('_', ' ')}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Position Themes */}
      {positionThemes && positionThemes.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-gray-300 mb-2">Position Themes</h4>
          <div className="flex flex-wrap gap-1">
            {positionThemes.slice(0, 8).map((theme, index) => (
              <span
                key={index}
                className="px-2 py-1 bg-blue-900/30 text-blue-300 text-xs rounded-full capitalize"
              >
                {theme.replace('_', ' ')}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Variations */}
      {positionAnalysis?.variations && positionAnalysis.variations.length > 0 && (
        <div className="mt-4">
          <h4 className="text-sm font-semibold text-gray-300 mb-2">Top Variations</h4>
          <div className="space-y-1">
            {positionAnalysis.variations.slice(0, 3).map((variation, index) => (
              <div key={index} className="text-xs font-mono text-gray-400">
                {index + 1}. {variation}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default AIAnalysisPanel;
