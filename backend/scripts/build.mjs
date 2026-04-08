import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  outfile: "build/index.js",
  bundle: true,
  format: "iife",
  globalName: "__nakamaModule",
  platform: "neutral",
  target: "es2020",
  tsconfig: "tsconfig.json",
  banner: {
    js: `"use strict";`,
  },
  footer: {
    js: `
var InitModule = __nakamaModule.InitModule;
`,
  },
});

