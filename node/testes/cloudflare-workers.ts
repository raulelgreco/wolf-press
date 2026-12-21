/**
 * Substituto de "cloudflare:workers" para rodar a suíte de test/ no Node (pnpm test:node-suite).
 * Monta o mesmo env que o vitest.config.ts dá ao Miniflare, com bancos em memória e mídia numa pasta temporária.
 */
import { mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ASSINATURA_MP_FALSA, falsoFontsource, TOKEN_MP_FALSO, TEST_HASH } from "../../test/falsos";
import { instalarGlobais, montarAmbiente } from "../ambiente";
import { abrirBanco } from "../d1";

const ler = (pasta: string) =>
  readdirSync(pasta)
    .filter((n) => n.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, queries: [readFileSync(join(pasta, name), "utf8")] }));

instalarGlobais();
// Como o outboundService do Miniflare: nada sai para a internet nos testes.
globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => falsoFontsource(new Request(input, init));

export const env = montarAmbiente({
  db: abrirBanco(":memory:"),
  midia: mkdtempSync(join(tmpdir(), "wp-teste-midia-")),
  cliente: "build/client",
  // Os mesmos valores de "vars" do wrangler.jsonc e das bindings do vitest.config.ts.
  vars: { SITE_URL: "https://exemplo.com.br", ADMIN_EMAIL: "admin@teste.dev", LOCAL_DEV: "0" },
  extra: {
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
    DB_VAZIO: abrirBanco(":memory:"),
    TEST_MIGRATIONS: [...ler("migrations"), ...ler("test/semente")],
    TEST_SO_MIGRACOES: ler("migrations"),
  },
}) as unknown as Env;
