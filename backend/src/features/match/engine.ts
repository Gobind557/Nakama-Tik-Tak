import type {
  CellValue,
  MatchSnapshot,
  MovePayload,
  PlayerIdentity,
  PlayerSnapshot,
  ResultType,
} from "@core/contracts";

const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

interface ProcessedRequestReceipt {
  requestId: string;
  appliedVersion: number;
}

export interface MatchState {
  matchId: string;
  board: CellValue[];
  players: Partial<Record<"X" | "O", PlayerIdentity>>;
  presenceByUserId: Record<string, nkruntime.Presence | null>;
  status: "waiting" | "playing" | "finished";
  currentTurn: "X" | "O" | null;
  winner: "X" | "O" | null;
  winningLine: number[] | null;
  resultType: ResultType | null;
  moveCount: number;
  processedRequests: Record<string, ProcessedRequestReceipt[]>;
  version: number;
}

export interface MoveValidationResult {
  ok: boolean;
  reason?: string;
}

export function createInitialState(matchId: string): MatchState {
  return {
    matchId,
    board: Array<CellValue>(9).fill(null),
    players: {},
    presenceByUserId: {},
    status: "waiting",
    currentTurn: null,
    winner: null,
    winningLine: null,
    resultType: null,
    moveCount: 0,
    processedRequests: {},
    version: 0,
  };
}

export function connectedPlayerCount(state: MatchState) {
  return Object.values(state.presenceByUserId).filter(Boolean).length;
}

export function getPlayerMark(state: MatchState, userId: string) {
  if (state.players.X?.userId === userId) {
    return "X";
  }

  if (state.players.O?.userId === userId) {
    return "O";
  }

  return null;
}

export function hasProcessedRequest(state: MatchState, userId: string, requestId: string) {
  return state.processedRequests[userId]?.some((entry) => entry.requestId === requestId) ?? false;
}

export function rememberProcessedRequest(state: MatchState, userId: string, requestId: string) {
  const existing = state.processedRequests[userId] ?? [];
  state.processedRequests[userId] = [
    ...existing.slice(-11),
    { requestId, appliedVersion: state.version },
  ];
}

export function checkWinner(board: CellValue[]) {
  return WINNING_LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[b] === board[c]) ?? null;
}

export function validateMove(
  state: MatchState,
  playerMark: "X" | "O",
  request: MovePayload,
): MoveValidationResult {
  if (!request.requestId || typeof request.requestId !== "string") {
    return { ok: false, reason: "Move is missing a valid request id." };
  }

  if (state.status !== "playing") {
    return { ok: false, reason: "Match is not active." };
  }

  if (playerMark !== state.currentTurn) {
    return { ok: false, reason: "It is not your turn." };
  }

  if (
    request.expectedVersion !== undefined &&
    (!Number.isInteger(request.expectedVersion) || request.expectedVersion !== state.version)
  ) {
    return { ok: false, reason: "Move was sent against stale state." };
  }

  if (!Number.isInteger(request.position) || request.position < 0 || request.position > 8) {
    return { ok: false, reason: "Move is out of bounds." };
  }

  if (state.board[request.position]) {
    return { ok: false, reason: "Cell is already occupied." };
  }

  return { ok: true };
}

export function applyMove(state: MatchState, playerMark: "X" | "O", position: number): MatchState {
  const board = [...state.board];
  board[position] = playerMark;

  const winningLine = checkWinner(board);
  const didFillBoard = board.every(Boolean);

  if (winningLine) {
    return {
      ...state,
      board,
      moveCount: state.moveCount + 1,
      status: "finished",
      resultType: "win",
      winner: playerMark,
      winningLine: [...winningLine],
      currentTurn: null,
      version: state.version + 1,
    };
  }

  if (didFillBoard) {
    return {
      ...state,
      board,
      moveCount: state.moveCount + 1,
      status: "finished",
      resultType: "draw",
      winner: null,
      winningLine: null,
      currentTurn: null,
      version: state.version + 1,
    };
  }

  return {
    ...state,
    board,
    moveCount: state.moveCount + 1,
    currentTurn: playerMark === "X" ? "O" : "X",
    version: state.version + 1,
  };
}

function buildPlayers(state: MatchState): Partial<Record<"X" | "O", PlayerSnapshot>> {
  const createPlayerSnapshot = (mark: "X" | "O", player?: PlayerIdentity): PlayerSnapshot | undefined => {
    if (!player) {
      return undefined;
    }

    return {
      userId: player.userId,
      username: player.username,
      mark,
      connected: Boolean(state.presenceByUserId[player.userId]),
    };
  };

  return {
    X: createPlayerSnapshot("X", state.players.X),
    O: createPlayerSnapshot("O", state.players.O),
  };
}

function deriveMessage(state: MatchState) {
  if (state.status === "waiting") {
    return "Waiting for another player...";
  }

  if (state.status === "finished") {
    if (state.resultType === "draw") {
      return "Match ended in a draw.";
    }

    if (state.resultType === "forfeit" && state.winner) {
      return `${state.winner} wins by forfeit.`;
    }

    if (state.winner) {
      return `${state.winner} wins the match.`;
    }
  }

  return `${state.currentTurn ?? "X"} to move`;
}

export function snapshotState(state: MatchState): MatchSnapshot {
  return {
    matchId: state.matchId,
    board: [...state.board],
    currentTurn: state.currentTurn,
    status: state.status,
    winner: state.winner,
    winningLine: state.winningLine ? [...state.winningLine] : null,
    players: buildPlayers(state),
    started: state.status !== "waiting",
    moveCount: state.moveCount,
    resultType: state.resultType,
    message: deriveMessage(state),
    version: state.version,
  };
}
