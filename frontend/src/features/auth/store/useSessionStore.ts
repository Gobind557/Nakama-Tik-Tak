import { create } from "zustand";
import type { Session, Socket } from "@heroiclabs/nakama-js";
import { nakamaService } from "@shared/lib/nakamaClient";

let initializeTask: Promise<void> | null = null;
let submitNicknameTask: Promise<void> | null = null;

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
  authError: string | null;
  initialize: () => Promise<void>;
  submitNickname: (nickname: string) => Promise<void>;
  hideUsernameModal: () => void;
  setSocket: (socket: Socket | null) => void;
}

export const useSessionStore = create<SessionStore>((set, get) => ({
  session: null,
  socket: null,
  user: null,
  isBootstrapping: true,
  showUsernameModal: true,
  authError: null,
  async initialize() {
    if (initializeTask) {
      return initializeTask;
    }

    initializeTask = (async () => {
      if (get().session && get().socket) {
        set({
          isBootstrapping: false,
          showUsernameModal: false,
          authError: null,
        });
        return;
      }

      const storedUsername = nakamaService.getStoredUsername();
      if (!storedUsername) {
        set({
          isBootstrapping: false,
          showUsernameModal: true,
        });
        return;
      }

      try {
        await get().submitNickname(storedUsername);
      } catch {
        set({
          isBootstrapping: false,
          showUsernameModal: true,
          authError: "We couldn't restore your session. Please enter your nickname again.",
        });
      }
    })();

    try {
      await initializeTask;
    } finally {
      initializeTask = null;
    }
  },
  async submitNickname(nickname: string) {
    if (submitNicknameTask) {
      return submitNicknameTask;
    }

    submitNicknameTask = (async () => {
      const trimmedNickname = nickname.trim();
      set({ isBootstrapping: true, authError: null });

      try {
        const existingUser = get().user;
        if (get().session && get().socket && existingUser?.username === trimmedNickname) {
          set({
            isBootstrapping: false,
            showUsernameModal: false,
            authError: null,
          });
          return;
        }

        const session = await nakamaService.authenticate(trimmedNickname);
        const socket = await nakamaService.connectSocket(session);

        set({
          session,
          socket,
          user: {
            userId: session.user_id ?? trimmedNickname,
            username: trimmedNickname,
          },
          isBootstrapping: false,
          showUsernameModal: false,
        });
      } catch (error) {
        set({
          isBootstrapping: false,
          showUsernameModal: true,
          authError: error instanceof Error ? error.message : "Unable to connect to the game server.",
        });
        throw error;
      }
    })();

    try {
      await submitNicknameTask;
    } finally {
      submitNicknameTask = null;
    }
  },
  hideUsernameModal() {
    if (get().session) {
      set({ showUsernameModal: false });
    }
  },
  setSocket(socket) {
    set({ socket });
  },
}));
