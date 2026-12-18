import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  // Em desenvolvimento a API roda no wrangler (pnpm dev:api).
  server: { proxy: { "/api": "http://localhost:8787" } },
});
