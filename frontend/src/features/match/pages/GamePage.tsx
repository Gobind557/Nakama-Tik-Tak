import { useEffect, useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { useLeaderboardStore } from "@features/leaderboard/store/useLeaderboardStore";
import { MatchmakingCard } from "@features/lobby/components/MatchmakingCard";
import { GameBoard } from "@features/match/components/GameBoard";
import { GameOverCard } from "@features/match/components/GameOverCard";
import { useMatchStore } from "@features/match/store/useMatchStore";
import { GlassPanel } from "@shared/components/GlassPanel";
import { cx } from "@shared/utils/cx";

export function GamePage() {
  const navigate = useNavigate();
  const { matchId = "" } = useParams();
  const user = useSessionStore((state) => state.user);
  const refreshLeaderboard = useLeaderboardStore((state) => state.refresh);
  const match = useMatchStore((state) => state.match);
  const snapshot = useMatchStore((state) => state.snapshot);
  const error = useMatchStore((state) => state.error);
  const isJoining = useMatchStore((state) => state.isJoining);
  const isLeaving = useMatchStore((state) => state.isLeaving);
  const pendingMovePosition = useMatchStore((state) => state.pendingMovePosition);
  const connectionState = useMatchStore((state) => state.connectionState);
  const clearError = useMatchStore((state) => state.clearError);
  const sendMove = useMatchStore((state) => state.sendMove);
  const leaveCurrentMatch = useMatchStore((state) => state.leaveCurrentMatch);
  const autoMatch = useMatchStore((state) => state.autoMatch);
  const joinMatchById = useMatchStore((state) => state.joinMatchById);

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

  const resultPoints = useMemo(() => {
    if (!snapshot || !playerMark || snapshot.status !== "finished") {
      return "";
    }

    if (snapshot.resultType === "draw") {
      return "+50 points";
    }

    return snapshot.winner === playerMark ? "+200 points" : "+0 points";
  }, [playerMark, snapshot]);

  useEffect(() => {
    if (snapshot?.status === "finished") {
      void refreshLeaderboard();
    }
  }, [refreshLeaderboard, snapshot?.status]);

  async function handlePlayAgain() {
    await refreshLeaderboard();
    const nextMatchId = await autoMatch();
    await joinMatchById(nextMatchId);
    navigate(`/game/${nextMatchId}`);
  }

  async function handleLeave() {
    await leaveCurrentMatch();
    await refreshLeaderboard();
    navigate("/");
  }

  if (!snapshot || isJoining) {
    return (
      <MatchmakingCard
        onCancel={() => void handleLeave()}
        statusLabel={connectionState === "reconnecting" ? "Reconnecting" : "Realtime Matchmaking"}
        title={error ? "Unable to sync the match" : "Joining match room..."}
        message={
          error ??
          "We're waiting for the authoritative match state before letting you interact with the board."
        }
        showSkeleton={!error}
      />
    );
  }

  const me = playerMark ? snapshot.players[playerMark] : undefined;
  const opponent = playerMark === "X" ? snapshot.players.O : snapshot.players.X;
  const boardDisabled =
    !isMyTurn ||
    snapshot.status !== "playing" ||
    connectionState !== "connected" ||
    pendingMovePosition !== null;

  return (
    <div className="grid flex-1 gap-6 xl:grid-cols-[1fr_360px]">
      <GlassPanel className="space-y-6">
        <div className="flex flex-col gap-4 rounded-[24px] border border-white/10 bg-slate-950/35 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid gap-3 sm:grid-cols-2">
            {[me, opponent].map((player, index) => {
              const isActive = player?.mark === snapshot.currentTurn;
              const label = index === 0 ? "You" : "Opponent";
              const isDisconnected = player && !player.connected;

              return (
                <div
                  key={label}
                  className={cx(
                    "rounded-2xl border border-white/10 px-4 py-3 transition",
                    isActive && "border-teal-300/60 bg-teal-300/10 shadow-[0_0_20px_rgba(45,212,191,0.18)]",
                    isDisconnected && "border-amber-300/35 bg-amber-300/8",
                  )}
                >
                  <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{label}</p>
                  <p className="mt-2 text-lg font-semibold text-white">{player?.username ?? "Waiting..."}</p>
                  <p className="mt-1 text-sm text-slate-300">
                    Mark {player?.mark ?? "?"}
                    {isDisconnected ? " | reconnecting" : ""}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="flex gap-3 self-start sm:self-auto">
            <div className="rounded-2xl border border-cyan-300/20 bg-cyan-300/10 px-4 py-3 text-center">
              <p className="text-xs uppercase tracking-[0.3em] text-cyan-100/75">Turn</p>
              <p className="mt-2 text-lg font-semibold text-white">{snapshot.currentTurn ?? "-"}</p>
            </div>
            <div
              className={cx(
                "rounded-2xl border px-4 py-3 text-center",
                connectionState === "connected"
                  ? "border-emerald-300/20 bg-emerald-300/10"
                  : "border-amber-300/20 bg-amber-300/10",
              )}
            >
              <p className="text-xs uppercase tracking-[0.3em] text-slate-200/75">Connection</p>
              <p className="mt-2 text-sm font-semibold text-white">
                {connectionState === "connected" ? "Live" : "Reconnecting"}
              </p>
            </div>
          </div>
        </div>

        {error ? (
          <div className="flex items-center justify-between gap-4 rounded-[22px] border border-amber-300/20 bg-amber-300/10 px-4 py-3 text-sm text-amber-50">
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

        <div className="grid gap-4 lg:grid-cols-[1fr_240px] lg:items-start">
          <GameBoard
            board={snapshot.board}
            disabled={boardDisabled}
            winningLine={snapshot.winningLine}
            pendingCell={pendingMovePosition}
            onSelect={(index) => void sendMove(index)}
          />

          <div className="space-y-4 rounded-[24px] border border-white/10 bg-white/6 p-4">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Command Feed</p>
              <p className="mt-3 text-lg font-medium text-white">{snapshot.message}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Your Turn</p>
              <p className="mt-2 text-base text-white">
                {snapshot.status === "finished"
                  ? "Match complete"
                  : isMyTurn
                    ? pendingMovePosition !== null
                      ? "Move submitted. Waiting for server confirmation."
                      : "You can place your mark now."
                    : "Waiting for the opponent's move."}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-slate-950/35 px-4 py-3">
              <p className="text-xs uppercase tracking-[0.25em] text-slate-400">Authority</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                Inputs are queued locally, but the board only commits after the Nakama match confirms the move.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 rounded-[24px] border border-white/10 bg-white/6 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-slate-400">Server State</p>
            <p className="mt-2 text-lg text-white">{snapshot.message}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLeave()}
            disabled={isLeaving}
            className="rounded-2xl border border-white/10 px-5 py-3 text-sm font-medium text-white transition hover:border-rose-400/40 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLeaving ? "Leaving..." : "Leave Game"}
          </button>
        </div>
      </GlassPanel>

      <div className="space-y-6">
        {snapshot.status === "finished" && (
          <GameOverCard
            title={resultTitle}
            points={resultPoints}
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
            <p>State Version: {snapshot.version}</p>
          </div>
        </GlassPanel>
      </div>
    </div>
  );
}
