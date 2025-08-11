
const EvaluationBar = ({ evaluation }) => {
  // Parse evaluation string to get numeric value
  const parseEvaluation = (evalStr) => {
    if (!evalStr) return 0;
    
    if (evalStr.includes('Mate')) {
      const mateStr = evalStr.toLowerCase();
      if (mateStr.includes('mate in')) {
        return mateStr.includes('-') ? -1000 : 1000;
      } else if (mateStr.includes('mated in')) {
        return -1000;
      }
    }
    
    // Parse numeric evaluation like "+1.5", "-0.3", etc.
    const numMatch = evalStr.match(/([+-]?)(\d+\.?\d*)/);
    if (numMatch) {
      const sign = numMatch[1] === '-' ? -1 : 1;
      const value = parseFloat(numMatch[2]);
      return sign * value;
    }
    
    return 0;
  };

  const evalValue = parseEvaluation(evaluation);
  
  // Convert to percentage for visual representation
  // Clamp between -10 and +10 for display purposes
  const clampedValue = Math.max(-10, Math.min(10, evalValue));
  const percentage = ((clampedValue + 10) / 20) * 100;
  
  // Determine color based on evaluation
  const getEvalColor = (value) => {
    if (Math.abs(value) >= 5) return value > 0 ? 'bg-green-500' : 'bg-red-500';
    if (Math.abs(value) >= 2) return value > 0 ? 'bg-green-400' : 'bg-red-400';
    if (Math.abs(value) >= 0.5) return value > 0 ? 'bg-green-300' : 'bg-red-300';
    return 'bg-gray-400';
  };

  const getEvalText = (value) => {
    if (evaluation?.includes('Mate')) return evaluation;
    return value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1);
  };

  return (
    <div className="bg-slate-800/50 backdrop-blur-sm rounded-xl p-4">
      <h3 className="text-lg font-semibold text-white mb-3">Position Evaluation</h3>
      
      {/* Vertical Evaluation Bar */}
      <div className="relative w-8 h-64 bg-gray-600 rounded-full overflow-hidden mb-3 mx-auto">
        {/* White advantage side (top) */}
        <div 
          className="absolute bottom-1/2 left-0 w-full bg-white transition-all duration-500 ease-out"
          style={{ height: `${Math.max(0, percentage - 50)}%` }}
        />
        {/* Black advantage side (bottom) */}
        <div 
          className="absolute top-1/2 left-0 w-full bg-black transition-all duration-500 ease-out"
          style={{ height: `${Math.max(0, 50 - percentage)}%` }}
        />
        {/* Center line */}
        <div className="absolute top-1/2 left-0 w-full h-0.5 bg-gray-400 transform -translate-y-0.5" />
      </div>
      
      {/* Evaluation text */}
      <div className="text-center">
        <span className={`text-lg font-bold ${evalValue > 0 ? 'text-green-400' : evalValue < 0 ? 'text-red-400' : 'text-gray-400'}`}>
          {getEvalText(evalValue)}
        </span>
        <div className="text-xs text-gray-400 mt-1">
          {evalValue > 3 ? 'White is winning' :
           evalValue > 1 ? 'White is better' :
           evalValue > -1 ? 'Equal position' :
           evalValue > -3 ? 'Black is better' :
           'Black is winning'}
        </div>
      </div>
    </div>
  );
};

export default EvaluationBar;
