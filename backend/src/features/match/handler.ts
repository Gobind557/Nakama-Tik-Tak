import { GAME_CONFIG } from "@core/config";
import { snapshotState } from "@features/match/engine";
import {
  assignPlayer,
  connectedPlayerCount,
  createInitialState,
  handleMove,
  markDisconnected,
  maybeStartGame,
  resolveForfeit,
  type MatchState,
} from "@features/match/engine";

function broadcastState(dispatcher: nkruntime.MatchDispatcher, state: MatchState) {
  dispatcher.broadcastMessage(
    GAME_CONFIG.opCode.state,
    JSON.stringify(snapshotState(state)),
    null,
    null,
    true,
  );
}

export const matchInit: nkruntime.MatchInitFunction<MatchState> = (ctx) => {
  const state = createInitialState(ctx.matchId);
  return {
    state,
    tickRate: 5,
    label: JSON.stringify(GAME_CONFIG.matchLabelOpen),
  };
};

export const matchJoinAttempt: nkruntime.MatchJoinAttemptFunction<MatchState> = (
  _ctx,
  _logger,
  _nk,
  _dispatcher,
  _tick,
  state,
  presence,
) => {
  const alreadyJoined =
    state.players.X?.userId === presence.userId || state.players.O?.userId === presence.userId;

  if (alreadyJoined) {
    return { state, accept: true };
  }

  if (connectedPlayerCount(state) >= 2) {
    return {
      state,
      accept: false,
      rejectMessage: "Match is already full.",
    };
  }

  return { state, accept: true };
};

export const matchJoin: nkruntime.MatchJoinFunction<MatchState> = (
  _ctx,
  _logger,
  _nk,
  dispatcher,
  _tick,
  state,
  presences,
) => {
  for (const presence of presences) {
    assignPlayer(state, presence);
  }

  maybeStartGame(state);
  if (connectedPlayerCount(state) >= 2) {
    dispatcher.matchLabelUpdate(JSON.stringify({ open: 0, mode: GAME_CONFIG.matchName }));
  }
  broadcastState(dispatcher, state);
  return { state };
};

export const matchLeave: nkruntime.MatchLeaveFunction<MatchState> = (
  _ctx,
  _logger,
  nk,
  dispatcher,
  _tick,
  state,
  presences,
) => {
  markDisconnected(state, presences);
  resolveForfeit(nk, state);
  broadcastState(dispatcher, state);
  return { state };
};

export const matchLoop: nkruntime.MatchLoopFunction<MatchState> = (
  _ctx,
  logger,
  nk,
  dispatcher,
  _tick,
  state,
  messages,
) => {
  if (connectedPlayerCount(state) === 0) {
    return { state: null };
  }

  let shouldBroadcast = false;

  for (const message of messages) {
    const result = handleMove(nk, state, message);
    if (!result.accepted && result.reason) {
      logger.debug("Rejected move from %s: %s", message.sender.userId, result.reason);
    }
    shouldBroadcast = shouldBroadcast || result.accepted || Boolean(result.reason);
  }

  if (shouldBroadcast) {
    broadcastState(dispatcher, state);
  }

  return { state };
};

export const matchTerminate: nkruntime.MatchTerminateFunction<MatchState> = (
  _ctx,
  _logger,
  _nk,
  dispatcher,
  _tick,
  state,
) => {
  broadcastState(dispatcher, state);
  return { state: null };
};

export const matchSignal: nkruntime.MatchSignalFunction<MatchState> = (
  _ctx,
  _logger,
  _nk,
  _dispatcher,
  _tick,
  state,
  data,
) => ({ state, data });

