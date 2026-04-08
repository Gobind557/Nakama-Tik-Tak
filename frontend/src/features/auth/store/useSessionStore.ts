import { create } from "zustand";
import type { Session, Socket } from "@heroiclabs/nakama-js";
import { nakamaService } from "@shared/lib/nakamaClient";

interface UserProfile {
  userId: string;
  username: string;
}

interface SessionStore {
  session: Session | null;
  socket: Socket | null;
  user: UserProfile | null;
  isBootstrapping: boolean;
  showUsernameModal: boolean;
  initialize: () => Promise<void>;
  submitNickname: (nickname: string) => Promise<void>;
  hideUsernameModal: () => void;
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  session: null,
  socket: null,
  user: null,
  isBootstrapping: true,
  showUsernameModal: true,
  async initialize() {
    const storedUsername = nakamaService.getStoredUsername();
    set({
      isBootstrapping: false,
      showUsernameModal: storedUsername.length === 0,
    });
  },
  async submitNickname(nickname: string) {
    set({ isBootstrapping: true });
    const session = await nakamaService.authenticate(nickname);
    const socket = await nakamaService.connectSocket(session);

    set({
      session,
      socket,
      user: {
        userId: session.user_id ?? nickname,
        username: nickname,
      },
      isBootstrapping: false,
      showUsernameModal: false,
    });
  },
  hideUsernameModal() {
    if (get().session) {
      set({ showUsernameModal: false });
    }
  },
}));
