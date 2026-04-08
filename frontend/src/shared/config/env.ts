const env = import.meta.env;

export const appEnv = {
  host: env.VITE_NAKAMA_HOST ?? "127.0.0.1",
  port: env.VITE_NAKAMA_PORT ?? "7350",
  serverKey: env.VITE_NAKAMA_SERVER_KEY ?? "defaultkey",
  useSSL: env.VITE_NAKAMA_USE_SSL === "true",
  matchName: env.VITE_MATCH_NAME ?? "tic_tac_toe",
};

