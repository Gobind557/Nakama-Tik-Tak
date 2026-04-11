import { GAME_CONFIG } from "@core/config";
import type { LeaderboardRow } from "@core/contracts";
import { getPlayerStats } from "@features/stats/service";

export function ensureLeaderboard(logger: nkruntime.Logger, nk: nkruntime.Nakama) {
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

export function recordLeaderboardScore(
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

export function listLeaderboard(nk: nkruntime.Nakama, limit = 10): LeaderboardRow[] {
  const records = nk.leaderboardRecordsList(GAME_CONFIG.leaderboardId, null, limit).records;

  return records.map((record, index) => {
    const stats = getPlayerStats(
      nk,
      record.ownerId,
      record.username ?? "Anonymous",
    );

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
