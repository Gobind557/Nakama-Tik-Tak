import { GAME_CONFIG } from "@core/config";
import type { PlayerStats } from "@core/contracts";

const DEFAULT_STATS = {
  wins: 0,
  losses: 0,
  draws: 0,
  score: 0,
};

function statsKey(userId: string) {
  return `${GAME_CONFIG.matchName}:${userId}`;
}

interface PlayerStatsRecord {
  stats: PlayerStats;
  version?: string;
}

function readPlayerStatsRecord(
  nk: nkruntime.Nakama,
  userId: string,
  username: string,
): PlayerStatsRecord {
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

export function getPlayerStats(nk: nkruntime.Nakama, userId: string, username: string): PlayerStats {
  return readPlayerStatsRecord(nk, userId, username).stats;
}

export function applyResultToStats(
  nk: nkruntime.Nakama,
  player: { userId: string; username: string },
  result: "win" | "loss" | "draw",
  scoreDelta: number,
) {
  return applyMatchResults(nk, [{ player, result, scoreDelta }])[0];
}

export function applyMatchResults(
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
