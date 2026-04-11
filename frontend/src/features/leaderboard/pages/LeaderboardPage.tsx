import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { LeaderboardTable } from "@features/leaderboard/components/LeaderboardTable";
import { useLeaderboardStore } from "@features/leaderboard/store/useLeaderboardStore";
import { GlassPanel } from "@shared/components/GlassPanel";

export function LeaderboardPage() {
  const navigate = useNavigate();
  const { user } = useSessionStore();
  const { rows, stats, refresh, isLoading } = useLeaderboardStore();

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Competitive Ladder</p>
          <h1 className="mt-2 text-4xl font-semibold text-white">Leaderboard</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate("/")}
          className="rounded-2xl border border-white/10 px-5 py-3 text-sm font-medium text-white transition hover:border-teal-300/50"
        >
          Back to Lobby
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <LeaderboardTable rows={rows} currentUserId={user?.userId} isLoading={isLoading} />
        <GlassPanel className="space-y-4">
          <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Your Stats</p>
          <h2 className="text-3xl font-semibold text-white">{user?.username ?? "Player"}</h2>
          <div className="grid gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
              <p className="text-sm text-slate-400">Wins / Losses / Draws</p>
              <p className="mt-2 text-2xl font-semibold text-white">
                {isLoading ? "..." : `${stats?.wins ?? 0} / ${stats?.losses ?? 0} / ${stats?.draws ?? 0}`}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
              <p className="text-sm text-slate-400">Score</p>
              <p className="mt-2 text-2xl font-semibold text-teal-300">{isLoading ? "..." : stats?.score ?? 0}</p>
            </div>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
