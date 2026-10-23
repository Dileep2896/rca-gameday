import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    watch: { usePolling: true, interval: 200, ignored: ["**/.cache/**"] },
  },
  test: { environment: "node", testTimeout: 20000 },
});
