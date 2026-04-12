import { GAME_CONFIG } from "@core/config";
import type { MatchMessageEnvelope, MovePayload } from "@core/contracts";
import {
  applyMove,
  connectedPlayerCount,
  createInitialState,
  getPlayerMark,
  hasProcessedRequest,
  rememberProcessedRequest,
  snapshotState,
  validateMove,
  type MatchState,
} from "@features/match/engine";
import { applyMatchResults } from "@features/stats/service";
import { recordLeaderboardScore } from "@features/leaderboard/service";

const OPEN_MATCH_LABEL = JSON.stringify(GAME_CONFIG.matchLabelOpen);

interface MessageResult {
  state: MatchState;
  accepted: boolean;
  broadcast: boolean;
  reason?: string;
}

function normalizeIncomingData(data: unknown) {
  if (typeof data === "string") {
    return data;
  }

  if (data instanceof ArrayBuffer) {
    try {
      return new TextDecoder().decode(new Uint8Array(data));
    } catch {
      return "";
    }
  }

  if (ArrayBuffer.isView(data)) {
    try {
      return new TextDecoder().decode(
        new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
      );
    } catch {
      return "";
    }
  }

  return "";
}

function getSenderUserId(message: nkruntime.MatchMessage) {
  const sender = (message as unknown as { sender?: nkruntime.Presence; presence?: nkruntime.Presence }).sender
    ?? (message as unknown as { sender?: nkruntime.Presence; presence?: nkruntime.Presence }).presence;

  return sender?.userId ?? "";
}

export function buildMatchLabel(state: MatchState) {
  const isOpen = state.status === "waiting" && connectedPlayerCount(state) < 2;
  return JSON.stringify({
    open: isOpen ? 1 : 0,
    mode: GAME_CONFIG.matchName,
  });
}

export function initializeMatch(matchId: string) {
  return {
    state: createInitialState(matchId),
    tickRate: 5,
    label: OPEN_MATCH_LABEL,
  };
}

export function canJoinMatch(state: MatchState, presence: nkruntime.Presence) {
  const alreadyJoined =
    state.players.X?.userId === presence.userId || state.players.O?.userId === presence.userId;

  if (alreadyJoined) {
    return { accept: true as const };
  }

  if (state.status === "finished") {
    return {
      accept: false as const,
      rejectMessage: "Match has already finished.",
    };
  }

  if (Object.keys(state.players).length >= 2) {
    return {
      accept: false as const,
      rejectMessage: "Match is already full.",
    };
  }

  return { accept: true as const };
}

export function registerJoinedPlayers(state: MatchState, presences: nkruntime.Presence[]) {
  for (const presence of presences) {
    const existingMark = getPlayerMark(state, presence.userId);
    const nextMark = existingMark ?? (!state.players.X ? "X" : "O");

    if (!state.players[nextMark]) {
      state.players[nextMark] = {
        userId: presence.userId,
        sessionId: presence.sessionId,
        username: presence.username,
      };
    } else if (existingMark) {
      state.players[existingMark] = {
        ...state.players[existingMark]!,
        sessionId: presence.sessionId,
        username: presence.username,
      };
    }

    state.presenceByUserId[presence.userId] = presence;
  }

  if (state.players.X && state.players.O && state.status === "waiting") {
    state.status = "playing";
    state.currentTurn = "X";
    state.version += 1;
  }
}

export function registerDisconnectedPlayers(state: MatchState, presences: nkruntime.Presence[]) {
  for (const presence of presences) {
    state.presenceByUserId[presence.userId] = null;
  }
}

function finalizeFinishedMatch(nk: nkruntime.Nakama, state: MatchState) {
  const x = state.players.X;
  const o = state.players.O;

  if (!x || !o || !state.resultType) {
    return;
  }

  if (state.resultType === "draw") {
    applyMatchResults(nk, [
      { player: x, result: "draw", scoreDelta: GAME_CONFIG.score.draw },
      { player: o, result: "draw", scoreDelta: GAME_CONFIG.score.draw },
    ]);
    return;
  }

  if (!state.winner) {
    return;
  }

  const winner = state.winner === "X" ? x : o;
  const loser = state.winner === "X" ? o : x;
  const updates = applyMatchResults(nk, [
    { player: winner, result: "win", scoreDelta: GAME_CONFIG.score.win },
    { player: loser, result: "loss", scoreDelta: GAME_CONFIG.score.loss },
  ]);
  const winnerStats = updates.find((entry) => entry.userId === winner.userId);

  if (winnerStats) {
    recordLeaderboardScore(nk, winner, winnerStats.score);
  }
}

export function resolveForfeit(nk: nkruntime.Nakama, state: MatchState) {
  if (state.status !== "playing") {
    return state;
  }

  const xConnected = Boolean(state.players.X && state.presenceByUserId[state.players.X.userId]);
  const oConnected = Boolean(state.players.O && state.presenceByUserId[state.players.O.userId]);

  if (xConnected === oConnected) {
    return state;
  }

  const nextState: MatchState = {
    ...state,
    status: "finished",
    resultType: "forfeit",
    winner: xConnected ? "X" : "O",
    winningLine: null,
    currentTurn: null,
    version: state.version + 1,
  };

  finalizeFinishedMatch(nk, nextState);
  return nextState;
}

function parseMoveRequest(message: nkruntime.MatchMessage): MovePayload | null {
  try {
    const envelope = JSON.parse(normalizeIncomingData(message.data)) as MatchMessageEnvelope<MovePayload>;

    if (envelope.type !== "move" || !envelope.payload) {
      return null;
    }

    return envelope.payload;
  } catch {
    return null;
  }
}

export function processMatchMessage(
  nk: nkruntime.Nakama,
  state: MatchState,
  message: nkruntime.MatchMessage,
): MessageResult {
  if (message.opCode !== GAME_CONFIG.opCode.move) {
    return { state, accepted: false, broadcast: false, reason: "Unsupported op code." };
  }

  const request = parseMoveRequest(message);

  if (!request) {
    return { state, accepted: false, broadcast: true, reason: "Malformed move payload." };
  }

  const senderUserId = getSenderUserId(message);
  const playerMark = getPlayerMark(state, senderUserId);
  if (!playerMark) {
    return { state, accepted: false, broadcast: true, reason: "Sender is not part of this match." };
  }

  if (hasProcessedRequest(state, senderUserId, request.requestId)) {
    return { state, accepted: true, broadcast: false };
  }

  const validation = validateMove(state, playerMark, request);
  if (!validation.ok) {
    return { state, accepted: false, broadcast: true, reason: validation.reason };
  }

  const nextState = applyMove(state, playerMark, request.position);
  rememberProcessedRequest(nextState, senderUserId, request.requestId);

  if (nextState.status === "finished") {
    finalizeFinishedMatch(nk, nextState);
  }

  return { state: nextState, accepted: true, broadcast: true };
}

export { connectedPlayerCount, snapshotState };
