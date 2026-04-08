export const GAME_CONFIG = {
  leaderboardId: "tic_tac_toe_leaderboard",
  collection: "player_stats",
  matchName: "tic_tac_toe",
  matchLabelOpen: { open: 1, mode: "tic_tac_toe" },
  score: {
    win: 200,
    draw: 50,
    loss: 0,
  },
  opCode: {
    state: 1,
    move: 2,
    error: 3,
  },
} as const;

