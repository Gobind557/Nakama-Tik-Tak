import { useNavigate } from "react-router-dom";
import { useLeaderboardStore } from "@features/leaderboard/store/useLeaderboardStore";
import { useMatchStore } from "@features/match/store/useMatchStore";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { GlassPanel } from "@shared/components/GlassPanel";

export function LobbyPage() {
  const navigate = useNavigate();
  const user = useSessionStore((state) => state.user);
  const isBootstrapping = useSessionStore((state) => state.isBootstrapping);
  const joinCode = useMatchStore((state) => state.joinCode);
  const setJoinCode = useMatchStore((state) => state.setJoinCode);
  const createMatch = useMatchStore((state) => state.createMatch);
  const autoMatch = useMatchStore((state) => state.autoMatch);
  const joinMatchById = useMatchStore((state) => state.joinMatchById);
  const isJoining = useMatchStore((state) => state.isJoining);
  const error = useMatchStore((state) => state.error);
  const clearError = useMatchStore((state) => state.clearError);
  const { stats, isLoading } = useLeaderboardStore();

  async function startCreateFlow() {
    const matchId = await createMatch();
    await joinMatchById(matchId);
    navigate(`/game/${matchId}`);
  }

  async function startAutoFlow() {
    const matchId = await autoMatch();
    await joinMatchById(matchId);
    navigate(`/game/${matchId}`);
  }

  async function handleJoin() {
    if (!joinCode.trim()) {
      return;
    }

    const matchId = joinCode.trim();
    await joinMatchById(matchId);
    navigate(`/game/${matchId}`);
  }

  return (
    <div className="grid flex-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <GlassPanel className="flex flex-col justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Multiplayer Arena</p>
          <h1 className="mt-4 max-w-xl text-5xl font-semibold tracking-tight text-white">
            Server-authoritative Tic-Tac-Toe with a clean futuristic feel.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-300">
            Create a private room, auto-match into an open game, or join with a match ID. Every
            board change is streamed from Nakama in realtime.
          </p>
        </div>

        {error ? (
          <div className="mt-8 flex items-center justify-between gap-4 rounded-[24px] border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-50">
            <span>{error}</span>
            <button
              type="button"
              onClick={clearError}
              className="rounded-full border border-white/10 px-3 py-1 text-xs uppercase tracking-[0.2em] text-white/80 transition hover:border-white/30"
            >
              Dismiss
            </button>
          </div>
        ) : null}

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          <button
            type="button"
            onClick={() => void startCreateFlow()}
            disabled={isBootstrapping || isJoining}
            className="rounded-[24px] bg-teal-300 px-5 py-4 text-left text-slate-950 transition hover:shadow-[0_0_26px_rgba(45,212,191,0.35)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            <p className="text-xs uppercase tracking-[0.3em]">Create</p>
            <p className="mt-2 text-xl font-semibold">New Match</p>
          </button>
          <button
            type="button"
            onClick={() => void startAutoFlow()}
            disabled={isBootstrapping || isJoining}
            className="rounded-[24px] border border-cyan-300/30 bg-cyan-300/10 px-5 py-4 text-left text-white transition hover:border-cyan-300/60 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-200">Quick Play</p>
            <p className="mt-2 text-xl font-semibold">Auto Match</p>
          </button>
          <div className="rounded-[24px] border border-white/10 bg-slate-950/35 p-4">
            <label className="text-xs uppercase tracking-[0.3em] text-slate-400">Join by Match ID</label>
            <input
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value)}
              placeholder="Enter match id"
              className="mt-3 w-full rounded-2xl border border-white/10 bg-white/6 px-4 py-3 text-sm text-white outline-none transition focus:border-teal-300/50 focus:shadow-[0_0_0_4px_rgba(45,212,191,0.12)]"
            />
            <button
              type="button"
              onClick={() => void handleJoin()}
              disabled={isBootstrapping || isJoining || joinCode.trim().length === 0}
              className="mt-3 w-full rounded-2xl border border-white/10 px-4 py-3 text-sm font-medium text-white transition hover:border-teal-300/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isJoining ? "Joining..." : "Join Match"}
            </button>
          </div>
        </div>
      </GlassPanel>

      <GlassPanel className="space-y-5">
        <div>
          <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Pilot</p>
          <h2 className="mt-2 text-3xl font-semibold text-white">{user?.username ?? "Guest"}</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
            <p className="text-sm text-slate-400">Wins</p>
            <p className="mt-2 text-3xl font-semibold text-teal-300">
              {isLoading ? (
                <span className="inline-block h-9 w-16 animate-pulse rounded-2xl bg-white/10 align-middle" />
              ) : (
                stats?.wins ?? 0
              )}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/6 p-4">
            <p className="text-sm text-slate-400">Score</p>
            <p className="mt-2 text-3xl font-semibold text-cyan-300">
              {isLoading ? (
                <span className="inline-block h-9 w-20 animate-pulse rounded-2xl bg-white/10 align-middle" />
              ) : (
                stats?.score ?? 0
              )}
            </p>
          </div>
        </div>
        <div className="rounded-[24px] border border-white/10 bg-slate-950/35 p-4 text-sm leading-7 text-slate-300">
          Every move is validated server-side, duplicate requests are ignored, and reconnects resync
          from the latest authoritative snapshot.
        </div>
        <button
          type="button"
          onClick={() => navigate("/leaderboard")}
          className="w-full rounded-2xl border border-white/10 px-5 py-4 text-base font-medium text-white transition hover:border-teal-300/50"
        >
          Open Leaderboard
        </button>
      </GlassPanel>
    </div>
  );
}
