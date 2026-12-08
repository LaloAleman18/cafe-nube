import { defineConfig } from "vite";
export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  server: {
    proxy: {
      "/api": process.env.DEV_API_ORIGIN || "http://localhost:8080",
    },
  },
});

