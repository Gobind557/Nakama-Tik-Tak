import { create } from "zustand";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { nakamaService } from "@shared/lib/nakamaClient";
import type { LeaderboardRow, PlayerStats } from "@shared/types/game";

interface LeaderboardStore {
  rows: LeaderboardRow[];
  stats: PlayerStats | null;
  isLoading: boolean;
  refresh: () => Promise<void>;
}

export const useLeaderboardStore = create<LeaderboardStore>((set) => ({
  rows: [],
  stats: null,
  isLoading: false,
  async refresh() {
    const session = useSessionStore.getState().session;
    if (!session) {
      return;
    }

    set({ isLoading: true });
    const [leaderboard, stats] = await Promise.all([
      nakamaService.getLeaderboard(session, 10),
      nakamaService.getPlayerStats(session),
    ]);

    set({
      rows: leaderboard.records,
      stats,
      isLoading: false,
    });
  },
}));
