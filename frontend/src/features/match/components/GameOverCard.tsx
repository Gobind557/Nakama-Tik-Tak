import { GlassPanel } from "@shared/components/GlassPanel";

interface GameOverCardProps {
  title: string;
  points: string;
  onPlayAgain: () => void;
  onBackToLobby: () => void;
}

export function GameOverCard({ title, points, onPlayAgain, onBackToLobby }: GameOverCardProps) {
  return (
    <GlassPanel className="space-y-6 text-center">
      <div>
        <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Game Over</p>
        <h3 className="mt-3 text-4xl font-semibold text-white">{title}</h3>
        <p className="mt-3 text-xl text-teal-300">{points}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={onPlayAgain}
          className="flex-1 rounded-2xl bg-teal-300 px-5 py-3 font-semibold text-slate-950 transition hover:shadow-[0_0_24px_rgba(45,212,191,0.35)]"
        >
          Play Again
        </button>
        <button
          type="button"
          onClick={onBackToLobby}
          className="flex-1 rounded-2xl border border-white/10 px-5 py-3 font-medium text-white transition hover:border-teal-300/50"
        >
          Back to Lobby
        </button>
      </div>
    </GlassPanel>
  );
}

