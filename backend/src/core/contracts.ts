export type CellValue = "X" | "O" | null;
export type GameStatus = "waiting" | "playing" | "finished";
export type ResultType = "win" | "draw" | "forfeit";

export interface PlayerIdentity {
  userId: string;
  sessionId: string;
  username: string;
}

export interface PlayerSnapshot {
  userId: string;
  username: string;
  mark: "X" | "O";
  connected: boolean;
}

export interface MatchSnapshot {
  matchId: string;
  board: CellValue[];
  currentTurn: "X" | "O" | null;
  status: GameStatus;
  winner: "X" | "O" | null;
  winningLine: number[] | null;
  players: Partial<Record<"X" | "O", PlayerSnapshot>>;
  started: boolean;
  moveCount: number;
  resultType: ResultType | null;
  message: string;
  version: number;
}

export interface MovePayload {
  requestId: string;
  position: number;
  expectedVersion?: number;
}

export interface MatchMessageEnvelope<T> {
  type: string;
  payload: T;
}

export interface PlayerStats {
  userId: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  score: number;
  updatedAt: string;
}

export interface LeaderboardRow {
  rank: number;
  ownerId: string;
  username: string;
  score: number;
  wins: number;
  losses: number;
  draws: number;
}
