import { create } from "zustand";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { nakamaService, type MatchDetails } from "@shared/lib/nakamaClient";
import type { MatchSnapshot } from "@shared/types/game";

type ConnectionState = "disconnected" | "connected" | "reconnecting";

interface MatchStore {
  match: MatchDetails | null;
  snapshot: MatchSnapshot | null;
  joinCode: string;
  error: string | null;
  isJoining: boolean;
  isLeaving: boolean;
  pendingMovePosition: number | null;
  connectionState: ConnectionState;
  setJoinCode: (value: string) => void;
  clearError: () => void;
  attachSocketListeners: () => (() => void);
  createMatch: () => Promise<string>;
  autoMatch: () => Promise<string>;
  joinMatchById: (matchId: string) => Promise<void>;
  leaveCurrentMatch: () => Promise<void>;
  sendMove: (position: number) => Promise<void>;
  hydrateSnapshot: (snapshot: MatchSnapshot) => void;
  reconnectToMatch: () => Promise<void>;
}

export const useMatchStore = create<MatchStore>((set, get) => ({
  match: null,
  snapshot: null,
  joinCode: "",
  error: null,
  isJoining: false,
  isLeaving: false,
  pendingMovePosition: null,
  connectionState: "disconnected",
  setJoinCode(value) {
    set({ joinCode: value });
  },
  clearError() {
    set({ error: null });
  },
  attachSocketListeners() {
    const socket = useSessionStore.getState().socket;
    if (!socket) {
      set({ connectionState: "disconnected" });
      return () => undefined;
    }

    socket.onmatchdata = (message) => {
      if (message.op_code !== 1) {
        return;
      }

      get().hydrateSnapshot(nakamaService.parseMatchData(message.data));
    };

    socket.ondisconnect = () => {
      const { match, connectionState } = get();
      if (!match) {
        set({ connectionState: "disconnected" });
        return;
      }

      if (connectionState === "reconnecting") {
        return;
      }

      set({
        connectionState: "reconnecting",
        pendingMovePosition: null,
        error: "Realtime connection dropped. Attempting to reconnect...",
      });
      void get().reconnectToMatch();
    };

    socket.onerror = () => {
      set({ error: "The realtime connection reported an unexpected error." });
    };

    set({ connectionState: "connected" });

    return () => {
      if (useSessionStore.getState().socket === socket) {
        socket.onmatchdata = () => undefined;
        socket.ondisconnect = () => undefined;
        socket.onerror = () => undefined;
      }
    };
  },
  async createMatch() {
    const session = useSessionStore.getState().session;
    if (!session) {
      throw new Error("Please set your nickname first.");
    }

    set({ isJoining: true, error: null });

    try {
      const { matchId } = await nakamaService.createAuthoritativeMatch(session);
      return matchId;
    } catch (error) {
      set({
        isJoining: false,
        error: error instanceof Error ? error.message : "Unable to create a match.",
      });
      throw error;
    }
  },
  async autoMatch() {
    const session = useSessionStore.getState().session;
    if (!session) {
      throw new Error("Please set your nickname first.");
    }

    set({ isJoining: true, error: null });

    try {
      const matchId = await nakamaService.autoMatch(session);
      if (!matchId) {
        throw new Error("Unable to find or create a match.");
      }
      return matchId;
    } catch (error) {
      set({
        isJoining: false,
        error: error instanceof Error ? error.message : "Unable to find or create a match.",
      });
      throw error;
    }
  },
  async joinMatchById(matchId: string) {
    const sessionStore = useSessionStore.getState();
    if (!sessionStore.session) {
      throw new Error("Please set your nickname first.");
    }

    set({ isJoining: true, error: null, pendingMovePosition: null, snapshot: null });

    try {
      let socket = sessionStore.socket;
      let didCreateSocket = false;
      if (!socket) {
        socket = await nakamaService.connectSocket(sessionStore.session);
        sessionStore.setSocket(socket);
        didCreateSocket = true;
      }

      if (didCreateSocket) {
        get().attachSocketListeners();
      }

      const match = await nakamaService.joinMatch(matchId);
      set((state) => ({
        match,
        snapshot: state.snapshot?.matchId === match.match_id ? state.snapshot : null,
        connectionState: "connected",
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : "Unable to join that match.",
        isJoining: false,
      });
      throw error;
    }
  },
  async leaveCurrentMatch() {
    const current = get().match;

    set({ isLeaving: true, error: null });

    try {
      if (current) {
        await nakamaService.leaveMatch(current.match_id);
      }

      set({
        match: null,
        snapshot: null,
        isJoining: false,
        joinCode: "",
        pendingMovePosition: null,
      });
    } finally {
      set({ isLeaving: false });
    }
  },
  async sendMove(position: number) {
    const { match, snapshot, pendingMovePosition, connectionState } = get();
    if (!match || !snapshot || pendingMovePosition !== null || connectionState !== "connected") {
      return;
    }

    set({ pendingMovePosition: position, error: null });

    try {
      await nakamaService.sendMove(match.match_id, position, snapshot.version);
    } catch (error) {
      set({
        pendingMovePosition: null,
        error: error instanceof Error ? error.message : "Unable to send your move.",
      });
    }
  },
  hydrateSnapshot(snapshot) {
    set((state) => {
      const currentSnapshot = state.snapshot;
      const isDifferentMatch = currentSnapshot && currentSnapshot.matchId !== snapshot.matchId;
      const isOlderSnapshot =
        currentSnapshot &&
        currentSnapshot.matchId === snapshot.matchId &&
        snapshot.version < currentSnapshot.version;

      if (isDifferentMatch || isOlderSnapshot) {
        return {
          isJoining: false,
          connectionState: "connected" as const,
        };
      }

      return {
        snapshot,
        isJoining: false,
        pendingMovePosition: null,
        connectionState: "connected" as const,
        error: null,
      };
    });
  },
  async reconnectToMatch() {
    const { session, setSocket } = useSessionStore.getState();
    const currentMatchId = get().match?.match_id;

    if (!session || !currentMatchId) {
      set({ connectionState: "disconnected" });
      return;
    }

    try {
      const socket = await nakamaService.reconnectSocket(session);
      setSocket(socket);
      get().attachSocketListeners();
      const match = await nakamaService.joinMatch(currentMatchId);
      set({
        match,
        connectionState: "connected",
        error: null,
      });
    } catch {
      set({
        connectionState: "disconnected",
        pendingMovePosition: null,
        error: "Connection lost. Please return to the lobby and join again.",
      });
    }
  },
}));
