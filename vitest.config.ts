import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Senha de teste: "senha-de-teste-123" (hash fixo, só existe aqui).
const TEST_HASH = "pbkdf2_sha256$1000$c2FsLXRlc3RlLTEyMzQ1Ng$xTzgCBdH6LL7CMQboIYe3ngpeuIIGhc9NSOQ99b1wEQ";

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations("./migrations"),
          ADMIN_EMAIL: "raul@teste.dev",
          ADMIN_PASSWORD_HASH: TEST_HASH,
          KEK: "A".repeat(43) + "=",
          LOCAL_DEV: "0", // testes simulam o site no ar (cadeado, HSTS)
        },
      },
    }),
  ],
  test: { include: ["test/**/*.test.ts"], setupFiles: ["./test/apply-migrations.ts"] },
}));
