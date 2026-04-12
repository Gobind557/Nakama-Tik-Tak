import { useEffect } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { UsernameModal } from "@features/auth/components/UsernameModal";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { LeaderboardPage } from "@features/leaderboard/pages/LeaderboardPage";
import { useLeaderboardStore } from "@features/leaderboard/store/useLeaderboardStore";
import { LobbyPage } from "@features/lobby/pages/LobbyPage";
import { GamePage } from "@features/match/pages/GamePage";
import { useMatchStore } from "@features/match/store/useMatchStore";
import { AppShell } from "@shared/components/AppShell";

export default function App() {
  const { initialize, session, socket } = useSessionStore();
  const { attachSocketListeners } = useMatchStore();
  const { refresh } = useLeaderboardStore();

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    if (session && socket) {
      const cleanup = attachSocketListeners();
      void refresh();
      return cleanup;
    }
    return undefined;
  }, [attachSocketListeners, refresh, session, socket]);

  return (
    <AppShell>
      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-sm uppercase tracking-[0.4em] text-teal-300/70">Nakama Arena</p>
          <h1 className="mt-2 text-2xl font-semibold text-white">Tic-Tac-Toe</h1>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<LobbyPage />} />
        <Route path="/game/:matchId" element={<GamePage />} />
        <Route path="/leaderboard" element={<LeaderboardPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <UsernameModal />
    </AppShell>
  );
}
