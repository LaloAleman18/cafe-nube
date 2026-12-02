import { defineConfig } from "vite";
export default defineConfig({
  server: {
    proxy: {
      "/api": process.env.DEV_API_ORIGIN || "http://localhost:8080",
    },
  },
});

