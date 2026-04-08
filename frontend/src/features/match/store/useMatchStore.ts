import { create } from "zustand";
import { useSessionStore } from "@features/auth/store/useSessionStore";
import { nakamaService, type MatchDetails } from "@shared/lib/nakamaClient";
import type { MatchSnapshot } from "@shared/types/game";

interface MatchStore {
  match: MatchDetails | null;
  snapshot: MatchSnapshot | null;
  isMatchmaking: boolean;
  joinCode: string;
  setJoinCode: (value: string) => void;
  attachSocketListeners: () => void;
  createMatch: () => Promise<string>;
  autoMatch: () => Promise<string>;
  joinMatchById: (matchId: string) => Promise<void>;
  leaveCurrentMatch: () => Promise<void>;
  sendMove: (position: number) => Promise<void>;
  hydrateSnapshot: (snapshot: MatchSnapshot) => void;
}

export const useMatchStore = create<MatchStore>((set, get) => ({
  match: null,
  snapshot: null,
  isMatchmaking: false,
  joinCode: "",
  setJoinCode(value) {
    set({ joinCode: value });
  },
  attachSocketListeners() {
    const socket = useSessionStore.getState().socket;
    if (!socket) {
      return;
    }

    socket.onmatchdata = (message) => {
      if (message.op_code !== 1) {
        return;
      }

      get().hydrateSnapshot(nakamaService.parseMatchData(message.data));
    };
  },
  async createMatch() {
    const session = useSessionStore.getState().session;
    if (!session) {
      throw new Error("Please set your nickname first.");
    }

    set({ isMatchmaking: true });
    const { matchId } = await nakamaService.createAuthoritativeMatch(session);
    return matchId;
  },
  async autoMatch() {
    const session = useSessionStore.getState().session;
    if (!session) {
      throw new Error("Please set your nickname first.");
    }

    set({ isMatchmaking: true });
    const matchId = await nakamaService.autoMatch(session);
    if (!matchId) {
      throw new Error("Unable to find or create a match.");
    }
    return matchId;
  },
  async joinMatchById(matchId: string) {
    const match = await nakamaService.joinMatch(matchId);
    set({
      match,
      isMatchmaking: true,
    });
  },
  async leaveCurrentMatch() {
    const current = get().match;
    if (!current) {
      return;
    }

    await nakamaService.leaveMatch(current.match_id);
    set({ match: null, snapshot: null, isMatchmaking: false, joinCode: "" });
  },
  async sendMove(position: number) {
    const current = get().match;
    if (!current) {
      return;
    }

    await nakamaService.sendMove(current.match_id, position);
  },
  hydrateSnapshot(snapshot) {
    set({
      snapshot,
      isMatchmaking: snapshot.status === "waiting",
    });
  },
}));
