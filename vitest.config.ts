import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

// Senha de teste: "senha-de-teste-123" (hash fixo, só existe aqui).
const TEST_HASH = "pbkdf2_sha256$1000$c2FsLXRlc3RlLTEyMzQ1Ng$xTzgCBdH6LL7CMQboIYe3ngpeuIIGhc9NSOQ99b1wEQ";

const variante = (id: string, arq: string) => ({ url: { woff2: `https://cdn.jsdelivr.net/fontsource/fonts/${id}@5.0.0/${arq}` } });
const META = (id: string, family: string) => ({
  id,
  family,
  category: "serif",
  subsets: ["latin"],
  variants: { "400": { normal: { latin: variante(id, "latin-400-normal.woff2") } }, "700": { normal: { latin: variante(id, "latin-700-normal.woff2") } } },
});
function falsoFontsource(req: Request): Response {
  const u = new URL(req.url);
  const json = (d: unknown) => new Response(JSON.stringify(d), { headers: { "content-type": "application/json" } });
  if (u.host === "api.fontsource.org" && u.pathname === "/v1/fonts")
    return json([
      { id: "fonte-teste", family: "Fonte Teste", category: "serif", type: "google" },
      { id: "fonte-ruim", family: "Fonte Ruim", category: "sans-serif", type: "google" },
      { id: "inter", family: "Inter", category: "sans-serif", type: "google" },
      { id: "cardo", family: "Cardo", category: "serif", type: "google" },
      { id: "fonte-caida", family: "Fonte Caida", category: "serif", type: "google" },
    ]);
  // A API devolve uma página de erro em vez de JSON, só para esta fonte.
  if (u.pathname === "/v1/fonts/fonte-caida") return new Response("<html>fora do ar</html>");
  const m = u.host === "api.fontsource.org" && /^\/v1\/fonts\/([a-z0-9-]+)$/.exec(u.pathname);
  if (m) return json(META(m[1]!, m[1]!.split("-").map((p) => p[0]!.toUpperCase() + p.slice(1)).join(" ")));
  if (u.host === "cdn.jsdelivr.net") return new Response(u.pathname.includes("fonte-ruim") ? "<html>erro</html>" : "wOF2" + "0".repeat(60));
  return new Response("fora do ar nos testes", { status: 599 });
}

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
          ADMIN_PASSWORD_HASH: TEST_HASH,
          KEK: "A".repeat(43) + "=",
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
