/**
 * Ponto de partida da tomada Node (hospedagem comum, cPanel "Setup Node.js App"): monta um `env` com as mesmas peças
 * que a Cloudflare entrega e chama o mesmo worker.fetch. Montado por `pnpm build:node` em build/node/servidor.mjs.
 *
 * Pasta de dados (WOLF_DADOS, padrão <projeto>/dados): wolf-press.db, midia/ e segredos.json (permissão 600).
 * Configurações: variáveis de ambiente SITE_URL, ADMIN_EMAIL, ALLOWED_ORIGINS, SMTP_HOST, SMTP_USER, PORT.
 * Segredos (KEK, SMTP_PASS, ADMIN_PASSWORD_HASH) ficam em segredos.json; a KEK é criada na primeira partida.
 */
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import worker from "../worker/index";
import { instalarGlobais, montarAmbiente } from "./ambiente";
import { aplicarPacote } from "./atualizar";
import { abrirBanco, aplicarMigracoes } from "./d1";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const cliente = join(raiz, "build/client");
const dados = resolve(process.env.WOLF_DADOS || join(raiz, "dados"));
mkdirSync(dados, { recursive: true });

// ---------- segredos ----------
const arqSegredos = join(dados, "segredos.json");
const segredos: Record<string, string> = existsSync(arqSegredos)
  ? JSON.parse(readFileSync(arqSegredos, "utf8"))
  : {};
if (!segredos.KEK) {
  segredos.KEK = Buffer.from(
    crypto.getRandomValues(new Uint8Array(32)),
  ).toString("base64");
  writeFileSync(arqSegredos, JSON.stringify(segredos, null, 2), {
    mode: 0o600,
  });
}
chmodSync(arqSegredos, 0o600);

// Código de instalação: prova de dono no assistente /instalar (só quem tem acesso ao servidor lê o arquivo).
const arqCodigo = join(dados, "CODIGO-DE-INSTALACAO.txt");
if (!existsSync(arqCodigo)) writeFileSync(arqCodigo, Buffer.from(crypto.getRandomValues(new Uint8Array(12))).toString("base64url") + "\n", { mode: 0o600 });
segredos.CODIGO_INSTALACAO = readFileSync(arqCodigo, "utf8").trim();

// ---------- banco ----------
const db = abrirBanco(join(dados, "wolf-press.db"));
const novas = await aplicarMigracoes(db, join(raiz, "migrations"));
if (novas.length) console.log(`Banco: ${novas.length} mudança(s) aplicada(s).`);

instalarGlobais();
const env = montarAmbiente({
  db,
  midia: join(dados, "midia"),
  cliente,
  vars: process.env,
  extra: {
    ...segredos,
    // Atualização pelo painel: só quando o site roda pelo arquivo de partida (estrutura versoes/ + servidor.js).
    ...(process.env.WOLF_RAIZ
      ? {
          ATUALIZAR: async (versao: string, pacote: { arquivo: string; tamanho: number; sha256: string }) => {
            await aplicarPacote({
              raiz: process.env.WOLF_RAIZ!,
              db,
              versao,
              pacote,
              baixar: async () => {
                const r = await fetch(`https://github.com/raulelgreco/wolf-press/releases/download/v${versao}/${pacote.arquivo}`);
                if (!r.ok) throw new Error(`Não foi possível baixar o pacote (${r.status})`);
                return new Uint8Array(await r.arrayBuffer());
              },
            });
            // Sai logo depois de responder: o gerenciador (Passenger, pm2, systemd) religa já na versão nova.
            setTimeout(() => process.exit(0), 1500).unref();
          },
        }
      : {}),
  },
}) as unknown as Env;

const erro = (e: unknown) => console.error("Erro em tarefa de fundo:", e);
const ctx = {
  waitUntil: (p: Promise<unknown>) => void p.catch(erro),
  passThroughOnException() {},
  props: {},
} as unknown as ExecutionContext;

// ---------- HTTP ----------
function pedido(req: IncomingMessage): Request {
  const h = new Headers();
  for (const [k, v] of Object.entries(req.headers))
    if (v !== undefined) for (const x of [v].flat()) h.append(k, x);
  // O IP vem da conexão (ou do proxy da hospedagem), nunca de um cabeçalho que o visitante possa inventar.
  const ip =
    (String(req.headers["x-forwarded-for"] ?? "").split(",")[0] ?? "").trim() ||
    req.socket.remoteAddress ||
    "local";
  h.set("cf-connecting-ip", ip);
  // Atrás do proxy da hospedagem o pedido chega em http; o protocolo de verdade vem em X-Forwarded-Proto.
  const host = req.headers.host ?? "localhost";
  const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(host);
  const proto =
    String(req.headers["x-forwarded-proto"] ?? "")
      .split(",")[0]
      ?.trim() || (local ? "http" : "https");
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
  if (r.body)
    for await (const parte of r.body as unknown as AsyncIterable<Uint8Array>)
      res.write(parte);
  res.end();
}

const servidor = createServer(async (req, res) => {
  try {
    await responder(res, await worker.fetch(pedido(req), env, ctx));
  } catch (e) {
    console.error(e);
    if (!res.headersSent)
      res.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    res.end("Erro no servidor");
  }
});
const porta = Number(process.env.PORT) || 3000;
servidor.listen(porta, () => {
  console.log(`Wolf Press no ar na porta ${porta} (dados em ${dados}).`);
  // Avisa o arquivo de partida (servidor.js) que esta versão ligou; sem ele, nada acontece.
  (globalThis as { __wolfPressLigado?: () => void }).__wolfPressLigado?.();
});

// A cada 10 minutos, como o agendamento da Cloudflare: traduções pendentes e limpeza.
const agendar = () =>
  worker.scheduled({} as ScheduledController, env, ctx).catch(erro);
setInterval(agendar, 10 * 60_000).unref();
setTimeout(agendar, 30_000).unref();
