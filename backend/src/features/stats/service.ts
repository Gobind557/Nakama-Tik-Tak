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

export function getPlayerStats(nk: nkruntime.Nakama, userId: string, username: string): PlayerStats {
  const objects = nk.storageRead([
    {
      collection: GAME_CONFIG.collection,
      key: statsKey(userId),
      userId,
    },
  ]);

  const existing = objects[0]?.value as Partial<PlayerStats> | undefined;

  return {
    userId,
    username: existing?.username ?? username,
    wins: existing?.wins ?? DEFAULT_STATS.wins,
    losses: existing?.losses ?? DEFAULT_STATS.losses,
    draws: existing?.draws ?? DEFAULT_STATS.draws,
    score: existing?.score ?? DEFAULT_STATS.score,
    updatedAt: existing?.updatedAt ?? new Date(0).toISOString(),
  };
}

export function writePlayerStats(nk: nkruntime.Nakama, stats: PlayerStats) {
  nk.storageWrite([
    {
      collection: GAME_CONFIG.collection,
      key: statsKey(stats.userId),
      userId: stats.userId,
      value: stats,
      permissionRead: 2,
      permissionWrite: 0,
    },
  ]);
}

export function applyResultToStats(
  nk: nkruntime.Nakama,
  player: { userId: string; username: string },
  result: "win" | "loss" | "draw",
  scoreDelta: number,
) {
  const current = getPlayerStats(nk, player.userId, player.username);
  const next: PlayerStats = {
    ...current,
    username: player.username,
    wins: current.wins + (result === "win" ? 1 : 0),
    losses: current.losses + (result === "loss" ? 1 : 0),
    draws: current.draws + (result === "draw" ? 1 : 0),
    score: current.score + scoreDelta,
    updatedAt: new Date().toISOString(),
  };

  writePlayerStats(nk, next);
  return next;
}

