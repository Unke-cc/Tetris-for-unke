export const ROWS = 20;
export const COLS = 10;
export const GHOST_ALPHA = 0.3;
export const QUIT_HOLD_DURATION = 1000;
export const RESTART_HOLD_DURATION = 1000;
export const COLORS = [
  null,
  'linear-gradient(135deg, rgba(230, 0, 103, 0.9), rgba(230, 0, 103, 0.7))',
  'linear-gradient(135deg, rgba(0, 230, 230, 0.9), rgba(0, 230, 230, 0.7))',
  'linear-gradient(135deg, rgba(230, 230, 0, 0.9), rgba(230, 230, 0, 0.7))',
  'linear-gradient(135deg, rgba(88, 166, 255, 0.9), rgba(88, 166, 255, 0.7))',
  'linear-gradient(135deg, rgba(124, 58, 237, 0.9), rgba(124, 58, 237, 0.7))',
  'linear-gradient(135deg, rgba(16, 185, 129, 0.9), rgba(16, 185, 129, 0.7))',
  'linear-gradient(135deg, rgba(239, 68, 68, 0.9), rgba(239, 68, 68, 0.7))',
  'linear-gradient(135deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.7))'
];
export const TETROMINOS = [
  [],
  [[0, 1, 0], [1, 1, 1]],
  [[2, 2, 2, 2]],
  [[3, 3], [3, 3]],
  [[0, 0, 4], [4, 4, 4]],
  [[5, 0, 0], [5, 5, 5]],
  [[0, 6, 6], [6, 6, 0]],
  [[7, 7, 0], [0, 7, 7]]
];
