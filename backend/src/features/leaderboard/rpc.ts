import { listLeaderboard } from "@features/leaderboard/service";
import { getPlayerStats } from "@features/stats/service";

export function getLeaderboardRpc(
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

export function getPlayerStatsRpc(
  ctx: nkruntime.RpcContext,
  _logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
) {
  const users = nk.usersGetId([ctx.userId]);
  const username = users[0]?.username ?? ctx.username ?? "Anonymous";
  const stats = getPlayerStats(nk, ctx.userId, username);
  return JSON.stringify(stats);
}

export function createMatchRpc(
  ctx: nkruntime.RpcContext,
  _logger: nkruntime.Logger,
  nk: nkruntime.Nakama,
) {
  const matchId = nk.matchCreate("tic_tac_toe", {
    creatorId: ctx.userId,
  });

  return JSON.stringify({ matchId });
}
