import { defineConfig } from "vite";

// base "./" lets the build run from any sub-path (GitHub Pages, Cloudflare, local).
export default defineConfig({
  base: "./",
  server: { host: true },
  build: { target: "es2022", sourcemap: false },
});
