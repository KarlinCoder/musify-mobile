import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      // El server Node corre el paquete deezer-graphql (ve "server/api.ts").
      "/api": "http://localhost:4010",
    },
  },
});
