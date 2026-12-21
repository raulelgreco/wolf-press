/**
 * Ponto de partida da tomada Node (hospedagem comum, cPanel "Setup Node.js App"): monta um `env` com as mesmas peças
 * que a Cloudflare entrega e chama o mesmo worker.fetch. Montado por `pnpm build:node` em build/node/servidor.mjs.
 *
 * Pasta de dados (WOLF_DADOS, padrão <projeto>/dados): wolf-press.db, midia/ e segredos.json (permissão 600).
 * Configurações: variáveis de ambiente SITE_URL, ADMIN_EMAIL, ALLOWED_ORIGINS, SMTP_HOST, SMTP_USER, PORT.
 * Segredos (KEK, SMTP_PASS, ADMIN_PASSWORD_HASH) ficam em segredos.json; a KEK é criada na primeira partida.
 */
import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import worker from "../worker/index";
import { abrirBanco, aplicarMigracoes } from "./d1";
import { ReescritorHtml } from "./html";
import { PastaDeArquivos } from "./r2";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cliente = join(raiz, "build/client");
const dados = resolve(process.env.WOLF_DADOS || join(raiz, "dados"));
mkdirSync(dados, { recursive: true });

// ---------- segredos ----------
const arqSegredos = join(dados, "segredos.json");
const segredos: Record<string, string> = existsSync(arqSegredos) ? JSON.parse(readFileSync(arqSegredos, "utf8")) : {};
if (!segredos.KEK) {
  segredos.KEK = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");
  writeFileSync(arqSegredos, JSON.stringify(segredos, null, 2), { mode: 0o600 });
}
chmodSync(arqSegredos, 0o600);

// ---------- banco ----------
const db = abrirBanco(join(dados, "wolf-press.db"));
const novas = await aplicarMigracoes(db, join(raiz, "migrations"));
if (novas.length) console.log(`Banco: ${novas.length} mudança(s) aplicada(s).`);

// ---------- arquivos do build (o que o "assets" do wrangler.jsonc faz) ----------
const TIPOS: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".json": "application/json",
  ".txt": "text/plain; charset=utf-8", ".ico": "image/x-icon",
};
const ASSETS = {
  async fetch(req: Request | string): Promise<Response> {
    const u = new URL(typeof req === "string" ? req : req.url);
    let p = resolve(cliente, "." + decodeURIComponent(u.pathname));
    const dentro = p === cliente || p.startsWith(cliente + sep);
    if (!dentro || !existsSync(p) || statSync(p).isDirectory() || p.endsWith(`${sep}_headers`)) p = join(cliente, "index.html"); // como "single-page-application"
    const h = new Headers({ "content-type": TIPOS[extname(p)] ?? "application/octet-stream" });
    if (u.pathname.startsWith("/assets/") && !p.endsWith("index.html")) h.set("cache-control", "public, max-age=31536000, immutable");
    const metodo = typeof req === "string" ? "GET" : req.method;
    return new Response(metodo === "HEAD" ? null : readFileSync(p), { headers: h });
  },
};

// ---------- o que a Cloudflare tem e o Node não ----------
const g = globalThis as Record<string, unknown>;
g.HTMLRewriter = ReescritorHtml;
// shortcut: sem cache (o catálogo de fontes é buscado a cada abertura da tela); trocar por cache em memória se pesar.
g.caches ??= { open: async () => ({ match: async () => undefined, put: async () => {} }) };

const env = {
  DB: db,
  MEDIA: new PastaDeArquivos(join(dados, "midia")),
  ASSETS,
  SITE_URL: process.env.SITE_URL ?? "",
  ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? "",
  ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS ?? "",
  SMTP_HOST: process.env.SMTP_HOST ?? "",
  SMTP_USER: process.env.SMTP_USER ?? "",
  LOCAL_DEV: process.env.LOCAL_DEV ?? "",
  ...segredos,
} as unknown as Env;

const erro = (e: unknown) => console.error("Erro em tarefa de fundo:", e);
const ctx = { waitUntil: (p: Promise<unknown>) => void p.catch(erro), passThroughOnException() {}, props: {} } as unknown as ExecutionContext;

// ---------- HTTP ----------
function pedido(req: IncomingMessage): Request {
  const h = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined) for (const x of [v].flat()) h.append(k, x);
  // O IP vem da conexão (ou do proxy da hospedagem), nunca de um cabeçalho que o visitante possa inventar.
  const ip = (String(req.headers["x-forwarded-for"] ?? "").split(",")[0] ?? "").trim() || req.socket.remoteAddress || "local";
  h.set("cf-connecting-ip", ip);
  // Atrás do proxy da hospedagem o pedido chega em http; o protocolo de verdade vem em X-Forwarded-Proto.
  const host = req.headers.host ?? "localhost";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  const proto = String(req.headers["x-forwarded-proto"] ?? "").split(",")[0]?.trim() || (local ? "http" : "https");
  const temCorpo = req.method !== "GET" && req.method !== "HEAD";
  return new Request(`${proto}://${host}${req.url ?? "/"}`, {
    method: req.method,
    headers: h,
    body: temCorpo ? (Readable.toWeb(req) as ReadableStream) : undefined,
    ...(temCorpo ? { duplex: "half" } : {}),
  } as RequestInit);
}

async function responder(res: ServerResponse, r: Response) {
  const cookies = r.headers.getSetCookie();
  const h: Record<string, string | string[]> = {};
  r.headers.forEach((v, k) => k !== "set-cookie" && (h[k] = v));
  if (cookies.length) h["set-cookie"] = cookies;
  res.writeHead(r.status, h);
  if (r.body) for await (const parte of r.body as unknown as AsyncIterable<Uint8Array>) res.write(parte);
  res.end();
}

const servidor = createServer(async (req, res) => {
  try {
    await responder(res, await worker.fetch(pedido(req), env, ctx));
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Erro no servidor");
  }
});
const porta = Number(process.env.PORT) || 3000;
servidor.listen(porta, () => console.log(`Wolf Press no ar na porta ${porta} (dados em ${dados}).`));

// A cada 10 minutos, como o agendamento da Cloudflare: traduções pendentes e limpeza.
const agendar = () => worker.scheduled({} as ScheduledController, env, ctx).catch(erro);
setInterval(agendar, 10 * 60_000).unref();
setTimeout(agendar, 30_000).unref();
