import { useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { MatchmakingCard } from "@features/lobby/components/MatchmakingCard";
import { GameBoard } from "@features/match/components/GameBoard";
import { GameOverCard } from "@features/match/components/GameOverCard";
import { useMatchStore } from "@features/match/store/useMatchStore";
import { GlassPanel } from "@shared/components/GlassPanel";
import { cx } from "@shared/utils/cx";

const SCORE_TEXT: Record<string, string> = {
  win: "+200 points",
  draw: "+50 points",
  forfeit: "+200 points",
};

export function GamePage() {
  const navigate = useNavigate();
  const { matchId = "" } = useParams();
  const { user } = useSessionStore();
  const { match, snapshot, isMatchmaking, sendMove, leaveCurrentMatch, autoMatch, joinMatchById } =
    useMatchStore();

  useEffect(() => {
    if (!match && matchId) {
      void joinMatchById(matchId);
    }
  }, [joinMatchById, match, matchId]);

  const playerMark = useMemo(() => {
    if (!snapshot || !user) {
      return null;
    }

    if (snapshot.players.X?.userId === user.userId) {
      return "X";
    }

    if (snapshot.players.O?.userId === user.userId) {
      return "O";
    }

    return null;
  }, [snapshot, user]);

  const isMyTurn = playerMark !== null && snapshot?.currentTurn === playerMark;

  const resultTitle = useMemo(() => {
    if (!snapshot || !playerMark || snapshot.status !== "finished") {
      return "";
    }

    if (snapshot.resultType === "draw") {
      return "Draw";
    }

    return snapshot.winner === playerMark ? "You Win" : "You Lose";
  }, [playerMark, snapshot]);

  async function handlePlayAgain() {
    const nextMatchId = await autoMatch();
    await joinMatchById(nextMatchId);
    navigate(`/game/${nextMatchId}`);
  }

  async function handleLeave() {
    await leaveCurrentMatch();
    navigate("/");
  }

  if (!snapshot || isMatchmaking) {
    return <MatchmakingCard onCancel={() => void handleLeave()} />;
  }

  const me = playerMark ? snapshot.players[playerMark] : undefined;
  const opponent = playerMark === "X" ? snapshot.players.O : snapshot.players.X;

  return (
    <div className="grid flex-1 gap-6 xl:grid-cols-[1fr_360px]">
      <GlassPanel className="space-y-6">
        <div className="flex flex-col gap-4 rounded-[24px] border border-white/10 bg-slate-950/35 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-3 sm:grid-cols-2">
            {[me, opponent].map((player, index) => {
              const isActive = player?.mark === snapshot.currentTurn;
              const label = index === 0 ? "You" : "Opponent";
              return (
                <div
                  key={label}
                  className={cx(
                    "rounded-2xl border border-white/10 px-4 py-3 transition",
                    isActive && "border-teal-300/60 bg-teal-300/10 shadow-[0_0_20px_rgba(45,212,191,0.18)]",
                  )}
                >
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{label}</p>
                  <p className="mt-2 text-lg font-semibold text-white">{player?.username ?? "Waiting..."}</p>
                  <p className="mt-1 text-sm text-slate-300">Mark {player?.mark ?? "?"}</p>
                </div>
              );
            })}
          </div>
          <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-center">
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-100/75">Turn</p>
            <p className="mt-2 text-lg font-semibold text-white">{snapshot.currentTurn ?? "-"}</p>
          </div>
        </div>

        <GameBoard
          board={snapshot.board}
          disabled={!isMyTurn || snapshot.status !== "playing"}
          winningLine={snapshot.winningLine}
          onSelect={(index) => void sendMove(index)}
        />

        <div className="flex flex-col gap-3 rounded-[24px] border border-white/10 bg-white/6 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Server State</p>
            <p className="mt-2 text-lg text-white">{snapshot.message}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLeave()}
            className="rounded-2xl border border-white/10 px-5 py-3 text-sm font-medium text-white transition hover:border-rose-400/40"
          >
            Leave Game
          </button>
        </div>
      </GlassPanel>

      <div className="space-y-6">
        {snapshot.status === "finished" && (
          <GameOverCard
            title={resultTitle}
            points={SCORE_TEXT[snapshot.resultType ?? "draw"]}
            onPlayAgain={() => void handlePlayAgain()}
            onBackToLobby={() => void handleLeave()}
          />
        )}
        <GlassPanel>
          <p className="text-sm uppercase tracking-[0.35em] text-teal-300/70">Match Info</p>
          <div className="mt-5 space-y-4 text-sm text-slate-300">
            <p>Match ID: {match?.match_id ?? matchId}</p>
            <p>Status: {snapshot.status}</p>
            <p>Total Moves: {snapshot.moveCount}</p>
            <p>Your Turn: {isMyTurn ? "Yes" : "No"}</p>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}

