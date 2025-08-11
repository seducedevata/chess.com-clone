// Shared types for analysis data structures used across components

export type PositionAnalysis = {
  fen?: string;
  best_move?: string;
  evaluation?: string;
  move_quality?: 'Best Move' | 'Excellent' | 'Good' | 'Inaccuracy' | 'Mistake' | 'Blunder' | string;
  centipawn_loss?: number | null;
  variations?: string[];
};

export type PositionThemes = {
  tactical_motifs?: string[];
  strategic_themes?: string[];
};

export type Analysis = {
  positionAnalysis?: PositionAnalysis;
  positionThemes?: PositionThemes;
};
