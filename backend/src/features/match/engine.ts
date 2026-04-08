import { GAME_CONFIG } from "@core/config";
import type {
  CellValue,
  MatchMessageEnvelope,
  MatchSnapshot,
  MovePayload,
  PlayerIdentity,
  PlayerSnapshot,
  ResultType,
} from "@core/contracts";
import { applyResultToStats } from "@features/stats/service";
import { recordWin } from "@features/leaderboard/service";

const WINNING_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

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
  processedRequests: Record<string, string[]>;
  lastError: string | null;
  version: number;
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
    lastError: null,
    version: 0,
  };
}

export function assignPlayer(state: MatchState, presence: nkruntime.Presence) {
  const taken = Object.values(state.players).map((player) => player?.userId);
  const mark = taken.includes(presence.userId) || !state.players.X ? "X" : "O";

  if (!state.players[mark]) {
    state.players[mark] = {
      userId: presence.userId,
      sessionId: presence.sessionId,
      username: presence.username,
    };
  }

  state.presenceByUserId[presence.userId] = presence;
}

export function markDisconnected(state: MatchState, presences: nkruntime.Presence[]) {
  for (const presence of presences) {
    state.presenceByUserId[presence.userId] = null;
  }
}

export function maybeStartGame(state: MatchState) {
  if (state.players.X && state.players.O && state.status === "waiting") {
    state.status = "playing";
    state.currentTurn = "X";
    state.lastError = null;
    state.version += 1;
  }
}

export function connectedPlayerCount(state: MatchState) {
  return Object.values(state.presenceByUserId).filter(Boolean).length;
}

function getPlayerMark(state: MatchState, userId: string) {
  if (state.players.X?.userId === userId) {
    return "X";
  }

  if (state.players.O?.userId === userId) {
    return "O";
  }

  return null;
}

function hasProcessedRequest(state: MatchState, userId: string, requestId: string) {
  return state.processedRequests[userId]?.includes(requestId) ?? false;
}

function rememberRequest(state: MatchState, userId: string, requestId: string) {
  const existing = state.processedRequests[userId] ?? [];
  // Keep a small rolling window so duplicate client retries stay idempotent
  // without letting the in-memory request history grow unbounded.
  state.processedRequests[userId] = [...existing.slice(-9), requestId];
}

function findWinningLine(board: CellValue[]) {
  return WINNING_LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[b] === board[c]) ?? null;
}

function buildPlayers(state: MatchState): Partial<Record<"X" | "O", PlayerSnapshot>> {
  const create = (mark: "X" | "O", player?: PlayerIdentity): PlayerSnapshot | undefined => {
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
    X: create("X", state.players.X),
    O: create("O", state.players.O),
  };
}

export function snapshotState(state: MatchState): MatchSnapshot {
  return {
    matchId: state.matchId,
    board: [...state.board],
    currentTurn: state.currentTurn,
    status: state.status,
    winner: state.winner,
    winningLine: state.winningLine,
    players: buildPlayers(state),
    started: state.status !== "waiting",
    moveCount: state.moveCount,
    resultType: state.resultType,
    message: deriveMessage(state),
    version: state.version,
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

    if (state.winner) {
      return `${state.winner} wins the match.`;
    }
  }

  return `${state.currentTurn ?? "X"} to move`;
}

function finishGame(state: MatchState, resultType: ResultType, winner: "X" | "O" | null, winningLine: number[] | null) {
  state.status = "finished";
  state.resultType = resultType;
  state.winner = winner;
  state.winningLine = winningLine;
  state.currentTurn = null;
  state.version += 1;
}

function applyMatchRewards(nk: nkruntime.Nakama, state: MatchState) {
  const x = state.players.X;
  const o = state.players.O;

  if (!x || !o) {
    return;
  }

  if (state.resultType === "draw") {
    applyResultToStats(nk, x, "draw", GAME_CONFIG.score.draw);
    applyResultToStats(nk, o, "draw", GAME_CONFIG.score.draw);
    return;
  }

  if (!state.winner) {
    return;
  }

  const winnerPlayer = state.winner === "X" ? x : o;
  const loserPlayer = state.winner === "X" ? o : x;

  const winnerStats = applyResultToStats(nk, winnerPlayer, "win", GAME_CONFIG.score.win);
  applyResultToStats(nk, loserPlayer, "loss", GAME_CONFIG.score.loss);
  recordWin(nk, winnerPlayer, winnerStats.score);
}

export function resolveForfeit(nk: nkruntime.Nakama, state: MatchState) {
  if (state.status !== "playing") {
    return;
  }

  const xConnected = Boolean(state.players.X && state.presenceByUserId[state.players.X.userId]);
  const oConnected = Boolean(state.players.O && state.presenceByUserId[state.players.O.userId]);

  if (xConnected === oConnected) {
    return;
  }

  // A single disconnected player immediately forfeits, which keeps the match
  // authoritative and removes any ambiguity for reconnect races.
  finishGame(state, "forfeit", xConnected ? "X" : "O", null);
  applyMatchRewards(nk, state);
}

export function handleMove(
  nk: nkruntime.Nakama,
  state: MatchState,
  message: nkruntime.MatchMessage,
): { accepted: boolean; reason?: string } {
  if (message.opCode !== GAME_CONFIG.opCode.move) {
    return { accepted: false, reason: "Unsupported op code." };
  }

  const envelope = JSON.parse(message.data) as MatchMessageEnvelope<MovePayload>;
  const request = envelope.payload;
  const playerMark = getPlayerMark(state, message.sender.userId);

  if (!playerMark) {
    return { accepted: false, reason: "Sender is not part of this match." };
  }

  if (hasProcessedRequest(state, message.sender.userId, request.requestId)) {
    return { accepted: true };
  }

  if (state.status !== "playing") {
    return { accepted: false, reason: "Match is not active." };
  }

  if (playerMark !== state.currentTurn) {
    return { accepted: false, reason: "It is not your turn." };
  }

  if (!Number.isInteger(request.position) || request.position < 0 || request.position > 8) {
    return { accepted: false, reason: "Move is out of bounds." };
  }

  if (state.board[request.position]) {
    return { accepted: false, reason: "Cell is already occupied." };
  }

  state.board[request.position] = playerMark;
  state.moveCount += 1;
  rememberRequest(state, message.sender.userId, request.requestId);

  const winningLine = findWinningLine(state.board);
  if (winningLine) {
    finishGame(state, "win", playerMark, winningLine);
    applyMatchRewards(nk, state);
    return { accepted: true };
  }

  if (state.board.every(Boolean)) {
    finishGame(state, "draw", null, null);
    applyMatchRewards(nk, state);
    return { accepted: true };
  }

  state.currentTurn = playerMark === "X" ? "O" : "X";
  state.version += 1;
  return { accepted: true };
}
