import { GAME_CONFIG } from "@core/config";
import {
  buildMatchLabel,
  canJoinMatch,
  connectedPlayerCount,
  initializeMatch,
  processMatchMessage,
  registerDisconnectedPlayers,
  registerJoinedPlayers,
  resolveForfeit,
  snapshotState,
  type MatchState,
} from "@features/match/service";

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

export function matchInit(
  ctx: nkruntime.MatchInitContext,
): nkruntime.MatchInitResult<MatchState> {
  return initializeMatch(ctx.matchId);
}

export function matchJoinAttempt(
  _ctx: nkruntime.MatchJoinAttemptContext,
  _logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  _dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  presence: readonly nkruntime.Presence[],
) {
  const decision = canJoinMatch(state, presence);
  return { state, ...decision };
}

export function matchJoin(
  _ctx: nkruntime.MatchJoinContext,
  _logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  presences: readonly nkruntime.Presence[],
) {
  registerJoinedPlayers(state, presences);
  dispatcher.matchLabelUpdate(buildMatchLabel(state));
  broadcastState(dispatcher, state);
  return { state };
}

export function matchLeave(
  _ctx: nkruntime.MatchLeaveContext,
  _logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  presences: readonly nkruntime.Presence[],
) {
  registerDisconnectedPlayers(state, presences);
  const nextState = resolveForfeit(nk, state);
  dispatcher.matchLabelUpdate(buildMatchLabel(nextState));
  broadcastState(dispatcher, nextState);
  return { state: nextState };
}

export function matchLoop(
  _ctx: nkruntime.MatchLoopContext,
  logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
  messages: readonly nkruntime.MatchMessage[],
) {
  if (connectedPlayerCount(state) === 0) {
    return { state: null };
  }

  let shouldBroadcast = false;
  let nextState = state;

  for (const message of messages) {
    const result = processMatchMessage(nk, nextState, message);
    if (!result.accepted && result.reason) {
      logger.debug(
        "Rejected move from %s: %s",
        message.sender.userId,
        result.reason,
      );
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

export function matchTerminate(
  _ctx: nkruntime.MatchTerminateContext,
  _logger: nkruntime.Logger,
  _nk: nkruntime.Nakama,
  dispatcher: nkruntime.MatchDispatcher,
  _tick: number,
  state: MatchState,
) {
  broadcastState(dispatcher, state);
  return { state: null };
}

export function matchSignal(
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
