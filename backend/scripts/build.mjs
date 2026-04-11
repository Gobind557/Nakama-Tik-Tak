import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  outfile: "build/index.js",
  bundle: true,
  format: "cjs",
  platform: "neutral",
  target: "es2020",
  tsconfig: "tsconfig.json",
  banner: {
    js: `var module = { exports: {} };
var exports = module.exports;`,
  },
  footer: {
    js: `var __nakama_global = typeof globalThis !== "undefined" ? globalThis :
                      typeof self !== "undefined" ? self :
                      typeof window !== "undefined" ? window :
                      typeof global !== "undefined" ? global :
                      this;
__nakama_global.InitModule = module.exports.InitModule;`,
  },
});

