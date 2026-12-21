import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// A suíte de test/ rodando no Node (tomada Node), com os módulos da Cloudflare trocados por substitutos: pnpm test:node-suite
export default defineConfig({
  resolve: {
    alias: {
      "cloudflare:test": resolve("node/testes/cloudflare-test.ts"),
      "cloudflare:workers": resolve("node/testes/cloudflare-workers.ts"),
      "cloudflare:sockets": resolve("node/sockets.ts"),
    },
  },
  test: {
    include: ["test/**/*.test.ts"],
    // Compara com o HTMLRewriter de verdade: só existe no workerd.
    exclude: ["test/reescritor.test.ts"],
    setupFiles: ["./test/apply-migrations.ts"],
    environment: "node",
  },
});
