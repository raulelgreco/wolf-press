import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

// Cada build ganha uma marca; o site compara a dele com /versao.json para avisar que há versão nova.
const VERSAO = { versao: Date.now().toString(36), data: new Date().toISOString() };
const versaoJson: Plugin = {
  name: "versao-json",
  generateBundle() {
    if (this.environment.name === "client") this.emitFile({ type: "asset", fileName: "versao.json", source: JSON.stringify(VERSAO) });
  },
};

export default defineConfig({
  plugins: [tailwindcss(), reactRouter(), versaoJson],
  define: { __VERSAO__: JSON.stringify(VERSAO) },
  // Em desenvolvimento a API roda no wrangler (pnpm dev:api).
  server: { proxy: { "/api": "http://localhost:8787" } },
});
