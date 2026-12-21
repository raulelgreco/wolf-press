import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";
import { ASSINATURA_MP_FALSA, falsoFontsource, TOKEN_MP_FALSO, TEST_HASH } from "./test/falsos";

export default defineConfig(async () => ({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      miniflare: {
        bindings: {
          // As migrações e, por cima, a semente dos testes (um site de exemplo); DB_VAZIO recebe só as migrações.
          TEST_MIGRATIONS: [...(await readD1Migrations("./migrations")), ...(await readD1Migrations("./test/semente"))],
          TEST_SO_MIGRACOES: await readD1Migrations("./migrations"),
          ADMIN_EMAIL: "admin@teste.dev",
          SITE_URL: "https://exemplo.com.br",
          ADMIN_PASSWORD_HASH: TEST_HASH,
          KEK: "A".repeat(43) + "=",
          GOOGLE_CLIENT_ID: "cliente-teste",
          GOOGLE_CLIENT_SECRET: "segredo-teste",
          MICROSOFT_CLIENT_ID: "ms-teste",
          MICROSOFT_CLIENT_SECRET: "segredo-teste",
          ORCID_CLIENT_ID: "orcid-teste",
          ORCID_CLIENT_SECRET: "segredo-teste",
          MP_ACCESS_TOKEN: TOKEN_MP_FALSO,
          MP_WEBHOOK_SECRET: ASSINATURA_MP_FALSA,
          LOCAL_DEV: "0", // testes simulam o site no ar (cadeado, HSTS)
        },
        d1Databases: ["DB_VAZIO"],
        // Fontsource e jsDelivr falsos: os testes nunca saem para a internet.
        outboundService: (req: Request) => falsoFontsource(req),
      },
    }),
  ],
  test: { include: ["test/**/*.test.ts"], setupFiles: ["./test/apply-migrations.ts"] },
}));
