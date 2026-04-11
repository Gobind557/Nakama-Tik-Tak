declare namespace nkruntime {
  interface Context {
    userId: string;
    username: string;
    matchId: string;
  }

  interface Logger {
    debug(message: string, ...args: unknown[]): void;
    info(message: string, ...args: unknown[]): void;
    warn(message: string, ...args: unknown[]): void;
    error(message: string, ...args: unknown[]): void;
  }

  interface Presence {
    userId: string;
    sessionId: string;
    username: string;
    node: string;
  }

  interface MatchMessage {
    opCode: number;
    data: string;
    sender: Presence;
  }

  interface MatchDispatcher {
    broadcastMessage(
      opCode: number,
      data: string | null,
      presences?: Presence[] | null,
      sender?: Presence | null,
      reliable?: boolean,
    ): void;
    matchLabelUpdate(label: string): void;
  }

  interface StorageWriteRequest {
    collection: string;
    key: string;
    userId: string;
    value: unknown;
    permissionRead?: number;
    permissionWrite?: number;
    version?: string;
  }

  interface StorageObject {
    collection: string;
    key: string;
    userId: string;
    value: unknown;
    version?: string;
  }

  interface LeaderboardRecord {
    ownerId: string;
    username?: string;
    score: number;
    rank?: number;
  }

  interface LeaderboardRecordsList {
    records: LeaderboardRecord[];
  }

  interface User {
    userId: string;
    username: string;
  }

  interface Nakama {
    leaderboardCreate(
      id: string,
      authoritative: boolean,
      sortOrder: string,
      operator: string,
      resetSchedule: string,
      metadata?: Record<string, unknown>,
      enableRanks?: boolean,
    ): void;
    leaderboardRecordWrite(
      leaderboardId: string,
      ownerId: string,
      username: string,
      score: number,
      subscore?: number,
      metadata?: Record<string, unknown>,
    ): unknown;
    leaderboardRecordsList(
      leaderboardId: string,
      ownerIds: string[] | null,
      limit: number,
      cursor?: string,
      expiryOverride?: number,
    ): LeaderboardRecordsList;
    storageRead(objects: Array<Pick<StorageWriteRequest, "collection" | "key" | "userId">>): StorageObject[];
    storageWrite(objects: StorageWriteRequest[]): unknown;
    matchCreate(module: string, params?: Record<string, unknown>): string;
    usersGetId(userIds: string[]): User[];
  }

  interface Initializer {
    registerRpc(id: string, fn: RpcFunction): void;
    registerMatch(name: string, handler: Record<string, unknown>): void;
  }

  type RpcFunction = (ctx: Context, logger: Logger, nk: Nakama, payload: string) => string;
  type MatchInitFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    params: Record<string, string>,
  ) => { state: T; tickRate: number; label: string };
  type MatchJoinAttemptFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    presence: Presence,
    metadata: Record<string, unknown>,
  ) => { state: T; accept: boolean; rejectMessage?: string };
  type MatchJoinFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    presences: Presence[],
  ) => { state: T };
  type MatchLeaveFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    presences: Presence[],
  ) => { state: T };
  type MatchLoopFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    messages: MatchMessage[],
  ) => { state: T | null };
  type MatchTerminateFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    graceSeconds: number,
  ) => { state: T | null };
  type MatchSignalFunction<T> = (
    ctx: Context,
    logger: Logger,
    nk: Nakama,
    dispatcher: MatchDispatcher,
    tick: number,
    state: T,
    data: string,
  ) => { state: T; data?: string };
}
