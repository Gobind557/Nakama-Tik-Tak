import { Client, Session, type Match, type Socket } from "@heroiclabs/nakama-js";
import { appEnv } from "@shared/config/env";
import type { LeaderboardRow, MatchSnapshot, PlayerStats } from "@shared/types/game";

const DEVICE_ID_KEY = "tic_tac_toe_device_id";
const AUTH_TOKEN_KEY = "tic_tac_toe_auth_token";
const REFRESH_TOKEN_KEY = "tic_tac_toe_refresh_token";
const USERNAME_KEY = "tic_tac_toe_username";

function getDeviceId() {
  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing) {
    return existing;
  }

  const next = crypto.randomUUID();
  window.localStorage.setItem(DEVICE_ID_KEY, next);
  return next;
}

function saveSession(session: Session) {
  window.localStorage.setItem(AUTH_TOKEN_KEY, session.token);
  window.localStorage.setItem(REFRESH_TOKEN_KEY, session.refresh_token);
}

function restoreSession() {
  const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
  const refresh = window.localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!token || !refresh) {
    return null;
  }

  return Session.restore(token, refresh);
}

function parsePayload<T>(payload: unknown) {
  if (payload === undefined) {
    throw new Error("Server returned an empty payload.");
  }

  return (typeof payload === "string" ? JSON.parse(payload) : payload) as T;
}

export class NakamaService {
  private client = new Client(appEnv.serverKey, appEnv.host, appEnv.port, appEnv.useSSL);
  private socket: Socket | null = null;

  getStoredUsername() {
    return window.localStorage.getItem(USERNAME_KEY) ?? "";
  }

  async authenticate(nickname: string) {
    const restored = restoreSession();
    let session = restored;

    if (!session || session.isexpired(Date.now() / 1000)) {
      session = await this.client.authenticateDevice(getDeviceId(), true, nickname);
    } else {
      await this.client.updateAccount(session, { username: nickname });
    }

    saveSession(session);
    window.localStorage.setItem(USERNAME_KEY, nickname);
    return session;
  }

  async connectSocket(session: Session, forceReconnect = false) {
    if (forceReconnect && this.socket) {
      this.socket.disconnect(false);
      this.socket = null;
    }

    if (this.socket) {
      return this.socket;
    }

    const socket = this.client.createSocket(appEnv.useSSL, false);
    await socket.connect(session, true);
    this.socket = socket;
    return socket;
  }

  async reconnectSocket(session: Session) {
    return this.connectSocket(session, true);
  }

  getSocket() {
    return this.socket;
  }

  async createAuthoritativeMatch(session: Session) {
    const response = await this.client.rpc(session, "createMatch", {});
    return parsePayload<{ matchId: string }>(response.payload);
  }

  async autoMatch(session: Session) {
    const matches = await this.client.listMatches(
      session,
      10,
      true,
      undefined,
      0,
      1,
      "+label.open:1 +label.mode:tic_tac_toe",
    );

    if (matches.matches && matches.matches.length > 0 && matches.matches[0].match_id) {
      return matches.matches[0].match_id;
    }

    const { matchId } = await this.createAuthoritativeMatch(session);
    return matchId;
  }

  async joinMatch(matchId: string) {
    if (!this.socket) {
      throw new Error("Socket is not connected.");
    }

    return this.socket.joinMatch(matchId);
  }

  async leaveMatch(matchId: string) {
    await this.socket?.leaveMatch(matchId);
  }

  async sendMove(matchId: string, position: number, expectedVersion?: number) {
    await this.socket?.sendMatchState(
      matchId,
      2,
      JSON.stringify({
        type: "move",
        payload: { requestId: crypto.randomUUID(), position, expectedVersion },
      }),
    );
  }

  parseMatchData(data: Uint8Array) {
    return JSON.parse(new TextDecoder().decode(data)) as MatchSnapshot;
  }

  async getLeaderboard(session: Session, limit = 10) {
    const response = await this.client.rpc(session, "getLeaderboard", { limit });
    return parsePayload<{ records: LeaderboardRow[] }>(response.payload);
  }

  async getPlayerStats(session: Session) {
    const response = await this.client.rpc(session, "getPlayerStats", {});
    return parsePayload<PlayerStats>(response.payload);
  }
}

export type MatchDetails = Match;

export const nakamaService = new NakamaService();
