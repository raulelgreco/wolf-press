/**
 * Ambiente da tomada Node: o mesmo `env` que a Cloudflare entrega ao worker (banco, arquivos, arquivos do build,
 * variáveis e segredos), mais o que o Node não tem (HTMLRewriter, caches). Usado pelo servidor e pela suíte no Node.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve, sep } from "node:path";
import type { BancoNode } from "./d1";
import { ReescritorHtml } from "./html";
import { PastaDeArquivos } from "./r2";

// ---------- arquivos do build (o que o "assets" do wrangler.jsonc faz) ----------
const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".json": "application/json",
  ".txt": "text/plain; charset=utf-8",
  ".ico": "image/x-icon",
};
export const assetsDe = (cliente: string) => ({
  async fetch(req: Request | string): Promise<Response> {
    const u = new URL(typeof req === "string" ? req : req.url);
    let p = resolve(cliente, "." + decodeURIComponent(u.pathname));
    const dentro = p === cliente || p.startsWith(cliente + sep);
    if (
      !dentro ||
      !existsSync(p) ||
      statSync(p).isDirectory() ||
      p.endsWith(`${sep}_headers`)
    )
      p = join(cliente, "index.html"); // como "single-page-application"
    const h = new Headers({
      "content-type": TIPOS[extname(p)] ?? "application/octet-stream",
    });
    if (u.pathname.startsWith("/assets/") && !p.endsWith("index.html"))
      h.set("cache-control", "public, max-age=31536000, immutable");
    const metodo = typeof req === "string" ? "GET" : req.method;
    return new Response(metodo === "HEAD" ? null : readFileSync(p), {
      headers: h,
    });
  },
});

// ---------- o que a Cloudflare tem e o Node não ----------
export function instalarGlobais() {
  const g = globalThis as Record<string, unknown>;
  g.HTMLRewriter = ReescritorHtml;
  // Limite conhecido: sem cache (o catálogo de fontes é buscado a cada abertura da tela); trocar por cache em memória se pesar.
  g.caches ??= {
    open: async () => ({ match: async () => undefined, put: async () => {} }),
  };
}

const VARS = [
  "SITE_URL",
  "ADMIN_EMAIL",
  "ALLOWED_ORIGINS",
  "SMTP_HOST",
  "SMTP_USER",
  "LOCAL_DEV",
] as const;

export function montarAmbiente(o: {
  db: BancoNode;
  midia: string;
  cliente: string;
  vars: Record<string, string | undefined>;
  extra?: Record<string, unknown>;
}) {
  return {
    DB: o.db,
    MEDIA: new PastaDeArquivos(o.midia),
    ASSETS: assetsDe(o.cliente),
    ...Object.fromEntries(VARS.map((k) => [k, o.vars[k] ?? ""])),
    ...o.extra,
  } as Record<string, unknown>;
}
