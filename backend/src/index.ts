type CellValue = "X" | "O" | null;
type GameStatus = "waiting" | "playing" | "finished";
type ResultType = "win" | "draw" | "forfeit";

interface PlayerIdentity {
  userId: string;
  sessionId: string;
  username: string;
}

interface PlayerSnapshot {
  userId: string;
  username: string;
  mark: "X" | "O";
  connected: boolean;
}

interface MatchSnapshot {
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

interface MovePayload {
  requestId: string;
  position: number;
  expectedVersion?: number;
}

interface MatchMessageEnvelope<T> {
  type: string;
  payload: T;
}

interface PlayerStats {
  userId: string;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  score: number;
  updatedAt: string;
}

interface LeaderboardRow {
  rank: number;
  ownerId: string;
  username: string;
  score: number;
  wins: number;
  losses: number;
  draws: number;
}

interface ProcessedRequestReceipt {
  requestId: string;
  appliedVersion: number;
}

interface MatchState {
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

interface MessageResult {
  state: MatchState;
  accepted: boolean;
  broadcast: boolean;
  reason?: string;
}

const GAME_CONFIG = {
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

const DEFAULT_STATS = {
  wins: 0,
  losses: 0,
  draws: 0,
  score: 0,
};

const OPEN_MATCH_LABEL = JSON.stringify(GAME_CONFIG.matchLabelOpen);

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

function statsKey(userId: string) {
  return `${GAME_CONFIG.matchName}:${userId}`;
}

function readPlayerStatsRecord(
  nk: nkruntime.Nakama,
  userId: string,
  username: string,
): { stats: PlayerStats; version?: string } {
  const objects = nk.storageRead([{ collection: GAME_CONFIG.collection, key: statsKey(userId), userId }]);
  const existingObject = objects[0];
  const existing = existingObject?.value as Partial<PlayerStats> | undefined;

  return {
    stats: {
      userId,
      username: existing?.username ?? username,
      wins: existing?.wins ?? DEFAULT_STATS.wins,
      losses: existing?.losses ?? DEFAULT_STATS.losses,
      draws: existing?.draws ?? DEFAULT_STATS.draws,
      score: existing?.score ?? DEFAULT_STATS.score,
      updatedAt: existing?.updatedAt ?? new Date(0).toISOString(),
    },
    version: existingObject?.version,
  };
}

function getPlayerStats(nk: nkruntime.Nakama, userId: string, username: string): PlayerStats {
  return readPlayerStatsRecord(nk, userId, username).stats;
}

function applyMatchResults(
  nk: nkruntime.Nakama,
  updates: Array<{
    player: { userId: string; username: string };
    result: "win" | "loss" | "draw";
    scoreDelta: number;
  }>,
) {
  const maxAttempts = 3;

  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const records = updates.map(({ player }) => readPlayerStatsRecord(nk, player.userId, player.username));
    const nextStats = updates.map(({ player, result, scoreDelta }, index) => {
      const current = records[index].stats;
      return {
        ...current,
        username: player.username,
        wins: current.wins + (result === "win" ? 1 : 0),
        losses: current.losses + (result === "loss" ? 1 : 0),
        draws: current.draws + (result === "draw" ? 1 : 0),
        score: current.score + scoreDelta,
        updatedAt: new Date().toISOString(),
      } satisfies PlayerStats;
    });

    try {
      nk.storageWrite(
        nextStats.map((stats, index) => ({
          collection: GAME_CONFIG.collection,
          key: statsKey(stats.userId),
          userId: stats.userId,
          value: stats,
          permissionRead: 2,
          permissionWrite: 0,
          version: records[index].version,
        })),
      );
      return nextStats;
    } catch (error) {
      if (attempt === maxAttempts - 1) {
        throw error;
      }
    }
  }

  return [];
}

function ensureLeaderboard(logger: nkruntime.Logger, nk: nkruntime.Nakama) {
  try {
    nk.leaderboardCreate(
      GAME_CONFIG.leaderboardId,
      true,
      "desc",
      "best",
      "",
      { game: GAME_CONFIG.matchName },
      true,
    );
  } catch (error) {
    logger.info("Leaderboard already exists or could not be created: %s", String(error));
  }
}

function recordLeaderboardScore(
  nk: nkruntime.Nakama,
  player: { userId: string; username: string },
  score: number,
) {
  nk.leaderboardRecordWrite(
    GAME_CONFIG.leaderboardId,
    player.userId,
    player.username,
    score,
    0,
    { result: "win" },
  );
}

function listLeaderboard(nk: nkruntime.Nakama, limit = 10): LeaderboardRow[] {
  const records = nk.leaderboardRecordsList(GAME_CONFIG.leaderboardId, null, limit).records;

  return records.map((record, index) => {
    const stats = getPlayerStats(nk, record.ownerId, record.username ?? "Anonymous");
    return {
      rank: record.rank ?? index + 1,
      ownerId: record.ownerId,
      username: stats.username,
      score: record.score,
      wins: stats.wins,
      losses: stats.losses,
      draws: stats.draws,
    };
  });
}

function getLeaderboardRpc(
  ctx: nkruntime.RpcContext,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  payload?: string,
) {
  const request = payload ? (JSON.parse(payload) as { limit?: number }) : {};
  const limit = Math.min(Math.max(request.limit ?? 10, 1), 50);
  const records = listLeaderboard(nk, limit);

  logger.debug("Fetched leaderboard for user %s", ctx.userId);
  return JSON.stringify({ records });
}

function getPlayerStatsRpc(
  ctx: nkruntime.RpcContext,
  _logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
) {
  const users = nk.usersGetId([ctx.userId]);
  const username = users[0]?.username ?? ctx.username ?? "Anonymous";
  const stats = getPlayerStats(nk, ctx.userId, username);
  return JSON.stringify(stats);
}

function createMatchRpc(
  ctx: nkruntime.RpcContext,
  _logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
) {
  const matchId = nk.matchCreate(GAME_CONFIG.matchName, {
    creatorId: ctx.userId,
  });

  return JSON.stringify({ matchId });
}

function createInitialState(matchId: string): MatchState {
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

function connectedPlayerCount(state: MatchState) {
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
  return state.processedRequests[userId]?.some((entry) => entry.requestId === requestId) ?? false;
}

function rememberProcessedRequest(state: MatchState, userId: string, requestId: string) {
  const existing = state.processedRequests[userId] ?? [];
  state.processedRequests[userId] = [
    ...existing.slice(-11),
    { requestId, appliedVersion: state.version },
  ];
}

function checkWinner(board: CellValue[]) {
  return WINNING_LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[b] === board[c]) ?? null;
}

function validateMove(
  state: MatchState,
  playerMark: "X" | "O",
  request: MovePayload,
): { ok: boolean; reason?: string } {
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

function applyMove(state: MatchState, playerMark: "X" | "O", position: number): MatchState {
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
  function createPlayerSnapshot(mark: "X" | "O", player?: PlayerIdentity): PlayerSnapshot | undefined {
    if (!player) {
      return undefined;
    }

    return {
      userId: player.userId,
      username: player.username,
      mark,
      connected: Boolean(state.presenceByUserId[player.userId]),
    };
  }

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

function snapshotState(state: MatchState): MatchSnapshot {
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

function bytesToString(bytes: Uint8Array) {
  let result = "";

  for (let index = 0; index < bytes.length; index += 1) {
    result += String.fromCharCode(bytes[index]);
  }

  return result;
}

function normalizeIncomingData(data: unknown) {
  if (typeof data === "string") {
    return data;
  }

  if (Object.prototype.toString.call(data) === "[object ArrayBuffer]") {
    try {
      return bytesToString(new Uint8Array(data as ArrayBuffer));
    } catch {
      return "";
    }
  }

  if (ArrayBuffer.isView(data)) {
    try {
      return bytesToString(
        new Uint8Array(
          data.buffer,
          data.byteOffset,
          data.byteLength,
        ),
      );
    } catch {
      return "";
    }
  }

  if (
    data
    && typeof data === "object"
    && "byteLength" in data
    && typeof (data as { byteLength?: unknown }).byteLength === "number"
  ) {
    try {
      return bytesToString(new Uint8Array(data as ArrayBufferLike));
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

function buildMatchLabel(state: MatchState) {
  const isOpen = state.status === "waiting" && connectedPlayerCount(state) < 2;
  return JSON.stringify({
    open: isOpen ? 1 : 0,
    mode: GAME_CONFIG.matchName,
  });
}

function initializeMatch(matchId: string) {
  return {
    state: createInitialState(matchId),
    tickRate: 5,
    label: OPEN_MATCH_LABEL,
  };
}

function canJoinMatch(state: MatchState, presence: nkruntime.Presence) {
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

function registerJoinedPlayers(state: MatchState, presences: nkruntime.Presence[]) {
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

function registerDisconnectedPlayers(state: MatchState, presences: nkruntime.Presence[]) {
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

function resolveForfeit(nk: nkruntime.Nakama, state: MatchState) {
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

function processMatchMessage(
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

function broadcastState(
  dispatcher: nkruntime.MatchDispatcher,
  state: MatchState,
) {
  dispatcher.broadcastMessage(
    GAME_CONFIG.opCode.state,
    JSON.stringify(snapshotState(state)),
    null,
    null,
    true,
  );
}

function matchInitHook(
  ctx: nkruntime.MatchInitContext,
): nkruntime.MatchInitResult<MatchState> {
  return initializeMatch(ctx.matchId);
}

function matchJoinAttemptHook(
  _ctx: nkruntime.MatchJoinAttemptContext,
  _logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  _dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  presence: nkruntime.Presence,
) {
  const decision = canJoinMatch(state, presence);
  return { state, ...decision };
}

function matchJoinHook(
  _ctx: nkruntime.MatchJoinContext,
  _logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  presences: nkruntime.Presence[],
) {
  registerJoinedPlayers(state, presences);
  dispatcher.matchLabelUpdate(buildMatchLabel(state));
  broadcastState(dispatcher, state);
  return { state };
}

function matchLeaveHook(
  _ctx: nkruntime.MatchLeaveContext,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  presences: nkruntime.Presence[],
) {
  registerDisconnectedPlayers(state, presences);
  const nextState = resolveForfeit(nk, state);

  try {
    dispatcher.matchLabelUpdate(buildMatchLabel(nextState));
    broadcastState(dispatcher, nextState);
  } catch (error) {
    logger.error("Failed to broadcast leave update: %s", String(error));
  }

  return { state: nextState };
}

function matchLoopHook(
  _ctx: nkruntime.MatchLoopContext,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  messages: nkruntime.MatchMessage[],
) {
  if (connectedPlayerCount(state) === 0) {
    return null;
  }

  let shouldBroadcast = false;
  let nextState = state;

  for (const message of messages) {
    const result = processMatchMessage(nk, nextState, message);
    if (!result.accepted && result.reason) {
      logger.info(
        "Rejected move. reason=%s opCode=%s sender=%s",
        result.reason,
        String((message as unknown as { opCode?: number; op_code?: number }).opCode ?? (message as unknown as { opCode?: number; op_code?: number }).op_code),
        String(
          (
            (message as unknown as { sender?: { userId?: string; user_id?: string } }).sender?.userId
            ?? (message as unknown as { sender?: { userId?: string; user_id?: string } }).sender?.user_id
            ?? (message as unknown as { presence?: { userId?: string; user_id?: string } }).presence?.userId
            ?? (message as unknown as { presence?: { userId?: string; user_id?: string } }).presence?.user_id
            ?? ""
          ),
        ),
      );
    } else if (result.accepted && result.broadcast) {
      logger.info("Accepted move. version=%s board=%s", String(result.state.version), JSON.stringify(result.state.board));
    }
    nextState = result.state;
    shouldBroadcast = shouldBroadcast || result.broadcast;
  }

  if (shouldBroadcast) {
    dispatcher.matchLabelUpdate(buildMatchLabel(nextState));
    broadcastState(dispatcher, nextState);
  }

  return { state: nextState };
}

function matchTerminateHook(
  _ctx: nkruntime.MatchTerminateContext,
  logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
) {
  try {
    broadcastState(dispatcher, state);
  } catch (error) {
    logger.error("Failed to broadcast terminate update: %s", String(error));
  }

  return null;
}

function matchSignalHook(
  _ctx: nkruntime.MatchSignalContext,
  _logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  _dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  data: unknown,
) {
  return { state, data };
}

function InitModule(
  _ctx: nkruntime.Context,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  initializer: nkruntime.Initializer,
) {
  ensureLeaderboard(logger, nk);

  initializer.registerRpc("getLeaderboard", getLeaderboardRpc);
  initializer.registerRpc("getPlayerStats", getPlayerStatsRpc);
  initializer.registerRpc("createMatch", createMatchRpc);

  initializer.registerMatch(GAME_CONFIG.matchName, {
    matchInit: matchInitHook,
    matchJoinAttempt: matchJoinAttemptHook,
    matchJoin: matchJoinHook,
    matchLeave: matchLeaveHook,
    matchLoop: matchLoopHook,
    matchSignal: matchSignalHook,
    matchTerminate: matchTerminateHook,
  });

  logger.info("Tic-Tac-Toe module loaded.");
}

!InitModule && InitModule.bind(null);
