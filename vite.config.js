import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // REST API -> Express
      "/api": {
        target: "http://localhost:4000",
        changeOrigin: true,
      },
      // Socket.IO (HTTP polling + WebSocket upgrade) -> Express
      "/socket.io": {
        target: "http://localhost:4000",
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
