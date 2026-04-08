import { GlassPanel } from "@shared/components/GlassPanel";
import { LoadingDots } from "@shared/components/LoadingDots";

interface MatchmakingCardProps {
  onCancel: () => void;
}

export function MatchmakingCard({ onCancel }: MatchmakingCardProps) {
  return (
    <GlassPanel className="mx-auto max-w-lg text-center">
      <p className="text-sm uppercase tracking-[0.35em] text-teal-300/75">Realtime Matchmaking</p>
      <h2 className="mt-4 text-3xl font-semibold text-white">Finding opponent…</h2>
      <p className="mt-2 text-slate-300">Usually takes ~20 seconds</p>
      <div className="mt-10">
        <LoadingDots />
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="mt-10 rounded-2xl border border-white/10 px-6 py-3 text-sm font-medium text-slate-200 transition hover:border-teal-300/50 hover:text-white"
      >
        Cancel
      </button>
    </GlassPanel>
  );
}

