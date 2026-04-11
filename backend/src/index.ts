import { GAME_CONFIG } from "@core/config";
import {
  createMatchRpc,
  getLeaderboardRpc,
  getPlayerStatsRpc,
} from "@features/leaderboard/rpc";
import { ensureLeaderboard } from "@features/leaderboard/service";
import {
  matchInit,
  matchJoinAttempt,
  matchJoin,
  matchLeave,
  matchLoop,
  matchSignal,
  matchTerminate,
} from "@features/match/handler";

export function InitModule(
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
    matchInit: matchInit,
    matchJoinAttempt: matchJoinAttempt,
    matchJoin: matchJoin,
    matchLeave: matchLeave,
    matchLoop: matchLoop,
    matchSignal: matchSignal,
    matchTerminate: matchTerminate,
  });

  logger.info("Tic-Tac-Toe module loaded.");
}
