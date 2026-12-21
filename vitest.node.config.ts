import { defineConfig } from "vitest/config";

// Testes da tomada Node (fora do workerd): pnpm test:node
export default defineConfig({ test: { include: ["test-node/**/*.test.ts"], environment: "node" } });
