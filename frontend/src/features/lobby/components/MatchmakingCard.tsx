import { GlassPanel } from "@shared/components/GlassPanel";
import { LoadingDots } from "@shared/components/LoadingDots";

interface MatchmakingCardProps {
  onCancel: () => void;
  title?: string;
  message?: string;
  statusLabel?: string;
  showSkeleton?: boolean;
}

export function MatchmakingCard({
  onCancel,
  title = "Finding opponent...",
  message = "Usually takes around 20 seconds. We'll keep your seat warm.",
  statusLabel = "Realtime Matchmaking",
  showSkeleton = true,
}: MatchmakingCardProps) {
  return (
    <GlassPanel className="mx-auto max-w-2xl text-center">
      <p className="text-sm uppercase tracking-[0.35em] text-teal-300/75">{statusLabel}</p>
      <h2 className="mt-4 text-3xl font-semibold text-white">{title}</h2>
      <p className="mx-auto mt-3 max-w-lg text-base leading-7 text-slate-300">{message}</p>
      <div className="mt-10">
        <LoadingDots />
      </div>
      {showSkeleton ? (
        <div className="mt-10 grid gap-3 text-left sm:grid-cols-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="rounded-[24px] border border-white/10 bg-white/6 p-4">
              <div className="h-3 w-20 rounded-full bg-white/10" />
              <div className="mt-4 h-8 w-full rounded-2xl bg-white/8" />
              <div className="mt-3 h-3 w-24 rounded-full bg-white/10" />
            </div>
          ))}
        </div>
      ) : null}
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
