import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  outfile: "build/index.js",
  bundle: false,
  platform: "neutral",
  target: "es2020",
  tsconfig: "tsconfig.json",
});
