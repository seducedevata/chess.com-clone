import React from 'react';

const MoveHistory = ({ moves }) => {
  return (
    <div className="glass-panel p-4">
      <h3 className="text-lg font-semibold text-white mb-2">Move History</h3>
      <div className="text-sm text-gray-300">
        {moves && moves.length > 0 ? (
          moves.map((move, index) => (
            <div key={index} className="mb-1">
              {index + 1}. {move}
            </div>
          ))
        ) : (
          <div>No moves yet</div>
        )}
      </div>
    </div>
  );
};

export default MoveHistory;
