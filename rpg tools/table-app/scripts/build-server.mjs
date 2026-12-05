// Bundles the server and the window program into plain JavaScript in build/, so neither needs tsx
// at run time. Packages stay in node_modules (they start real programs such as claude.exe).
import { build } from "esbuild";

await build({
  entryPoints: {
    server: "server/index.ts",
    "electron-main": "electron/main.ts",
  },
  outdir: "build",
  outExtension: { ".js": ".mjs" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  packages: "external",
  sourcemap: "linked",
  logLevel: "warning",
});
console.log("Built build/server.mjs and build/electron-main.mjs");
