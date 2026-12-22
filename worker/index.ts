import { disposicao, MAX_ARQUIVO_BYTES, tipoDoArquivo } from "./arquivo";
import { conferirRespostas, FormularioInput, type CampoForm } from "./formulario";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { b64url } from "./b64";
import { detectImage, MAX_IMAGE_BYTES } from "./image";
import { DUMMY_HASH, hashPassword, verifyPassword } from "./password";
import { entrar, usuarioDaSessao } from "./usuarios";
import { InstalarInput, instalacaoPendente, instalar } from "./instalar";
import { CHAVES_PUBLICAS, compararVersoes, consultarAtualizacao, ENDERECO_VERSAO } from "./versoes";
import { bancoEmDia } from "./migracoes";
import { atualizarPeloGitHub, clienteGitHub, voltarNoGitHub } from "./github";
import { VERSAO_INSTALADA } from "./versao";
import { importKek, open, seal } from "./aead";
import { PROVIDERS, testConnection, type AiProvider } from "./ai";
import { aplicar, invalidar, pendentes, rodarPendentes, traduzirTudo, type Kind as TKind } from "./traducao";
import { feedXml, fichasPendentes, llmsTxt, materiaMd, securityTxt } from "./llms";
import { avisarIndexNow, chaveIndexNow } from "./indexnow";
import { resumirETraduzir, resumosPendentes } from "./resumo";
import { enviarSmtp, montarMensagem } from "./email";
import { paginaComSeo, robots, sitemap } from "./seo";
import { Aparencia, ESQUEMAS, lerConfig, type ChaveConfig, type Config, dadosSmtp } from "./config";
import { isbot } from "isbot";
import { aparelhoDe, caminhoValido, curtidasPublicas, diaBrasil, origemDe } from "./estatisticas";
import { ContactInput, NOME_ASSUNTO, ItemInput, KINDS, LoginInput, PageInput, PaginaInput, PostInput, type Kind, type PageKey, AuthorInput } from "./schemas";
import { PAGINA_DO_KIND, tipoDe } from "../app/tipos";
import { amostraDaFonte, catalogo, ErroFonte, fontesInstaladas, instalarFonte } from "./fontes";
import { abrirZip, ErroTema, fontesParaTema, lerZipTema, MAX_ZIP, resolverFontes, zipDoTema, type TemaJson } from "./temas";
import { temaDoWordPress, type Relatorio } from "./wordpress";
import { sessaoValida, SESSION, sha256 } from "./sessao";
import { montarLivro } from "./livro";
import { avisoAssinado, criarPreferencia, lerPagamento } from "./pagamento";
import { blocosParaRevisar, conversaParaTexto, perguntarIA, PROMPT_ORTOGRAFIA, promptAssistente, sugestoesValidas, temIA, type Fala } from "./ia";
import { aplicarTrocasDocx, comentarDocx, docxParaHtml, ehDocx, textoDoBloco } from "./docx";
import { apagarConta, nivel, PAPEIS, chamadaAberta, lerChamada, organizadoresDe, type Conta, contaDaSessao, contaDoEmail, COOKIE_CONTA, COOKIE_OAUTH, criarSessao, destinoSeguro, DIAS_SESSAO, encerrarSessao, idaAoGoogle, pedirLink, usarLink, cpfValido, TITULACOES, lerPerfil, perfilCompleto, PROVEDORES, type Provedor, urlDoProvedor, voltaDoProvedor, contaDoProvedor, ligarProvedor, type Liga } from "./contas";
import { carregarDemo, siteVazio } from "./demo";

type AppEnv = { Bindings: Env };
type Ctx = Context<AppEnv>;

const DAY = 86_400_000;
const now = () => new Date().toISOString();
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();
const ip = (c: Ctx) => c.req.header("cf-connecting-ip") ?? "local";
const fail = (c: Ctx, status: 400 | 401 | 403 | 404 | 409 | 413 | 415 | 429 | 502, erro: string, campos?: unknown) =>
  c.json({ erro, ...(campos ? { campos } : {}) }, status);

const newToken = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

/** Corpo JSON validado; inválido → 400 com o primeiro erro de cada campo. */
async function body<S extends z.ZodType>(c: Ctx, schema: S): Promise<z.infer<S> | Response> {
  const raw = await c.req.json().catch(() => undefined);
  const r = schema.safeParse(raw);
  if (r.success) return r.data;
  const campos: Record<string, string> = {};
  for (const i of r.error.issues) campos[i.path.join(".") || "_"] ??= i.message;
  return fail(c, 400, "Confira os campos destacados", campos);
}

/**
 * Até `max` ocorrências por IP na janela. Registra a atual ANTES de contar (na mesma transação): assim pedidos
 * simultâneos se enxergam e não passam todos juntos pelo limite.
 */
async function limited(c: Ctx, kind: string, max: number, windowMs: number) {
  const db = c.env.DB;
  const [, conta] = await db.batch([
    db.prepare("INSERT INTO hits (kind, ip, at) VALUES (?, ?, ?)").bind(kind, ip(c), now()),
    db.prepare("SELECT COUNT(*) AS n FROM hits WHERE kind = ? AND ip = ? AND at > ?").bind(kind, ip(c), ago(windowMs)),
  ]);
  return ((conta?.results[0] as { n: number } | undefined)?.n ?? 0) > max;
}

/**
 * Senhas erradas por e-mail (o limite por endereço não pega quem tenta de muitos endereços). Guarda só o
 * SHA-256 do e-mail. Limite alto de propósito: trava o ataque sem deixar fácil trancar o dono para fora.
 */
const MAX_ERROS_EMAIL = 30;
const chaveDoEmail = async (email: string) => `email:${await sha256(email.trim().toLowerCase())}`;
async function emailTravado(c: Ctx, kind: string, email: string) {
  const r = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM hits WHERE kind = ? AND ip = ? AND at > ?").bind(kind, await chaveDoEmail(email), ago(60 * 60_000)).first<{ n: number }>();
  return (r?.n ?? 0) >= MAX_ERROS_EMAIL;
}
const anotarErro = async (c: Ctx, kind: string, email: string) =>
  c.env.DB.prepare("INSERT INTO hits (kind, ip, at) VALUES (?, ?, ?)").bind(kind, await chaveDoEmail(email), now()).run();
const limparErros = async (c: Ctx, kind: string, email: string) => c.env.DB.prepare("DELETE FROM hits WHERE kind = ? AND ip = ?").bind(kind, await chaveDoEmail(email)).run();

// ---------- linhas do banco → JSON público ----------
type PostRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  cover: string | null;
  published: number;
  published_at: string | null;
  updated_at: string;
  tema: string | null;
  subtema: string | null;
  resumo_ia: string | null;
  seo?: string;
  curtidas?: number;
  author_id?: string | null;
  autor_id?: string;
  autor_nome?: string;
  autor_foto?: string | null;
};
// Autor da matéria: o escolhido ou, se não há (ou foi excluído), o padrão.
const AUTOR_COLS = "a.id AS autor_id, a.name AS autor_nome, a.photo AS autor_foto";
const AUTOR_JOIN = `LEFT JOIN authors a ON a.id = COALESCE((SELECT id FROM authors WHERE id = posts.author_id), (SELECT id FROM authors WHERE is_default = 1))`;
const lerSeo = (v: unknown) => (typeof v === "string" ? (JSON.parse(v) as Record<string, unknown>) : null);
const post = (r: PostRow) => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  excerpt: r.excerpt,
  body: r.body,
  cover: r.cover,
  published: r.published === 1,
  publishedAt: r.published_at,
  updatedAt: r.updated_at,
  tema: r.tema,
  subtema: r.subtema,
  resumoIa: r.resumo_ia,
  seo: lerSeo(r.seo),
  curtidas: curtidasPublicas(r.curtidas ?? 0),
  authorId: r.author_id ?? null,
  autor: r.autor_id ? { id: r.autor_id, nome: r.autor_nome ?? "", foto: r.autor_foto ?? null } : null,
});
type ItemRow = Omit<z.infer<typeof ItemInput>, "published" | "seo" | "extra"> & { id: string; kind: Kind; pagina_id: string | null; published: number; seo: string; extra: string };
const item = (r: ItemRow) => ({ ...r, published: r.published === 1, seo: lerSeo(r.seo), extra: JSON.parse(r.extra || "{}") as z.infer<typeof ItemInput>["extra"] });
/** Item para o site público: sem os e-mails dos organizadores das chamadas. */
const itemPublico = (r: ItemRow) => {
  const i = item(r);
  delete i.extra.organizadores;
  return i;
};

async function page(db: D1Database, key: PageKey) {
  const r = await db.prepare("SELECT data FROM pages WHERE key = ?").bind(key).first<{ data: string }>();
  return r ? (JSON.parse(r.data) as unknown) : null;
}

export const app = new Hono<AppEnv>().basePath("/api");

app.use(async (c, next) => {
  await next();
  c.header("x-content-type-options", "nosniff");
  if (!c.res.headers.has("cache-control")) c.header("cache-control", "no-store");
});

// Corpo grande demais só serve para gastar o servidor: 1 MB para dados, 5 MB para imagem (conferido no envio).
app.use(async (c, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(c.req.method) || c.req.path === "/api/admin/media" || /^\/api\/conta\/(submissoes(\/[0-9a-f-]{36}\/versoes)?|organizacao\/[^/]+\/livro)$/.test(c.req.path) || c.req.path === "/api/admin/temas") return next();
  const tam = c.req.header("content-length");
  // Envio "em pedaços" (sem tamanho declarado) não passa: navegadores sempre declaram.
  if (c.req.raw.body && tam === undefined) return fail(c, 413, "Envio sem tamanho declarado");
  const n = Number(tam ?? "0");
  if (!Number.isFinite(n) || n > 1_000_000) return fail(c, 413, "Envio grande demais");
  return next();
});

// CSRF: toda gravação precisa vir do próprio site (ou de uma origem listada). O cookie Lax é a segunda camada.
app.use(async (c, next) => {
  if (["GET", "HEAD", "OPTIONS"].includes(c.req.method)) return next();
  // Aviso do Mercado Pago vem de fora (sem origin): vale só com a assinatura, conferida na própria rota.
  if (c.req.path === "/api/pagamentos/mercadopago") return next();
  const origin = c.req.header("origin");
  const allowed = new Set([new URL(c.req.url).origin, ...c.env.ALLOWED_ORIGINS.split(",").map((s) => s.trim())]);
  if (!origin || !allowed.has(origin)) return fail(c, 403, "Origem não permitida");
  return next();
});

// ---------- público ----------
// Idioma pelo país que a Cloudflare viu na visita (o IP não é guardado nem enviado a ninguém).
const PAISES: Record<string, string> = {
  pt: "BR PT AO MZ CV GW ST TL",
  es: "ES MX AR CO CL PE VE EC GT CU BO DO HN PY SV NI CR PA UY GQ PR",
  it: "IT SM VA",
};
const LANG_DO_PAIS = new Map(Object.entries(PAISES).flatMap(([l, cs]) => cs.split(" ").map((c) => [c, l] as const)));
export const langDoPais = (pais: string | undefined) =>
  pais && /^[A-Z]{2}$/.test(pais) && pais !== "XX" && pais !== "T1" ? (LANG_DO_PAIS.get(pais) ?? "en") : null;

app.get("/geo", (c) => {
  const pais = (c.req.raw as Request & { cf?: { country?: string } }).cf?.country;
  c.header("cache-control", "private, no-store");
  return c.json({ lang: langDoPais(pais) });
});

app.get("/site", async (c) => {
  const keys = ["site", "sobre", "contato", "privacidade", "atuacao"] as const;
  const antigas = await Promise.all(keys.map(async (k) => ({ k, ...((await page(c.env.DB, k)) as object) })));
  const [[site, sobre, contato, privacidade, atuacao], cfg] = await Promise.all([
    aplicar(c.env.DB, "page", c.req.query("lang"), antigas, (p) => p.k),
    lerConfig(c.env.DB),
  ]);
  // O e-mail (servidor e destino dos avisos) nunca vai ao público.
  const { email: _, ...config } = cfg;
  // Páginas publicadas (para o menu): só o que o site precisa para montar links.
  const { results: pags } = await c.env.DB.prepare("SELECT id, slug, title, tipo FROM paginas WHERE published = 1 ORDER BY title").all<{ id: string; slug: string; title: string; tipo: string }>();
  const paginas = await aplicar(c.env.DB, "pagina", c.req.query("lang"), pags, (p) => p.id);
  return c.json({ site, sobre, contato, privacidade, atuacao, config, paginas });
});

app.get("/posts", async (c) => {
  const limit = Math.min(Math.max(Number(c.req.query("limit")) || 20, 1), 50);
  const offset = Math.max(Number(c.req.query("offset")) || 0, 0);
  // Busca simples no título e no resumo (o % e o _ digitados valem como texto).
  const q = (c.req.query("q") ?? "").trim().slice(0, 80);
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  // Só estas categorias (lista separada por vírgula), para páginas de notícias e páginas de categoria.
  const temas = (c.req.query("tema") ?? "").split(",").filter(Boolean).slice(0, 30);
  const { results } = await c.env.DB.prepare(
    `SELECT id, slug, title, excerpt, '' AS body, cover, published, published_at, updated_at, tema, subtema, resumo_ia FROM posts
     WHERE published = 1 AND published_at <= ?1 AND (?4 IS NULL OR title LIKE ?4 ESCAPE '\\' OR excerpt LIKE ?4 ESCAPE '\\')
       AND (?5 = '[]' OR tema IN (SELECT value FROM json_each(?5)))
     ORDER BY published_at DESC LIMIT ?2 OFFSET ?3`,
  )
    .bind(now(), limit + 1, offset, q ? like : null, JSON.stringify(temas))
    .all<PostRow>();
  const lista = await aplicar(c.env.DB, "post", c.req.query("lang"), results.slice(0, limit), (r) => r.id);
  return c.json({ posts: lista.map(post), more: results.length > limit });
});

app.get("/posts-mais-lidas", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, slug, title, excerpt, '' AS body, cover, published, published_at, updated_at, tema, subtema, resumo_ia FROM posts WHERE published = 1 AND published_at <= ? AND views > 0 ORDER BY views DESC, published_at DESC LIMIT 5",
  )
    .bind(now())
    .all<PostRow>();
  return c.json((await aplicar(c.env.DB, "post", c.req.query("lang"), results, (r) => r.id)).map(post));
});

app.get("/posts/:slug", async (c) => {
  const r = await c.env.DB.prepare(`SELECT posts.*, ${AUTOR_COLS} FROM posts ${AUTOR_JOIN} WHERE slug = ? AND published = 1 AND published_at <= ?`)
    .bind(c.req.param("slug"), now())
    .first<PostRow>();
  if (!r) return fail(c, 404, "Matéria não encontrada");
  // Limite conhecido: conta toda abertura (sem filtrar robôs/repetições); bom o bastante para ordenar "Mais lidas".
  c.executionCtx.waitUntil(c.env.DB.prepare("UPDATE posts SET views = views + 1 WHERE id = ?").bind(r.id).run());
  const [t] = await aplicar(c.env.DB, "post", c.req.query("lang"), [r], (x) => x.id);
  return c.json(post(t ?? r));
});

// Curtir e compartilhar: um de cada por matéria, por endereço, por dia (o navegador também lembra que já curtiu).
for (const [acao, coluna] of [["curtir", "curtidas"], ["compartilhar", "compartilhamentos"]] as const)
  app.post(`/posts/:slug/${acao}`, async (c) => {
    const r = await c.env.DB.prepare("SELECT id FROM posts WHERE slug = ? AND published = 1 AND published_at <= ?")
      .bind(c.req.param("slug"), now())
      .first<{ id: string }>();
    if (!r) return fail(c, 404, "Matéria não encontrada");
    if (isbot(c.req.header("user-agent") ?? "")) return c.json({ ok: false });
    if (await limited(c, `${acao}:${r.id}`, 1, DAY)) return fail(c, 429, "Você já fez isso hoje");
    const n = await c.env.DB.prepare(`UPDATE posts SET ${coluna} = ${coluna} + 1 WHERE id = ? RETURNING ${coluna} AS n`)
      .bind(r.id)
      .first<{ n: number }>();
    return c.json(acao === "curtir" ? { curtidas: curtidasPublicas(n?.n ?? 0) } : { ok: true });
  });

// Uma página vista. `nova` = primeira página da visita (vem com a origem). Robôs e o painel não contam.
app.post("/visita", async (c) => {
  const d = (await c.req.json().catch(() => null)) as { caminho?: unknown; ref?: unknown; nova?: unknown } | null;
  const caminho = caminhoValido(d?.caminho);
  const ua = c.req.header("user-agent") ?? "";
  if (!caminho || !ua || isbot(ua)) return c.body(null, 204);
  if (await limited(c, "visita", 300, 600_000)) return c.body(null, 204);
  const nova = d?.nova === true;
  const pais = (c.req.raw as Request & { cf?: { country?: string } }).cf?.country ?? "";
  await c.env.DB.prepare(
    `INSERT INTO visitas (dia, caminho, origem, pais, aparelho, paginas, entradas) VALUES (?, ?, ?, ?, ?, 1, ?)
     ON CONFLICT DO UPDATE SET paginas = paginas + 1, entradas = entradas + excluded.entradas`,
  )
    .bind(diaBrasil(), caminho, nova ? origemDe(typeof d?.ref === "string" ? d.ref : undefined, new URL(c.req.url).hostname) : "", /^[A-Z]{2}$/.test(pais) ? pais : "??", aparelhoDe(ua), nova ? 1 : 0)
    .run();
  return c.body(null, 204);
});

app.get("/items/:kind", async (c) => {
  const kind = c.req.param("kind") as Kind;
  if (!KINDS.includes(kind)) return fail(c, 404, "Seção não encontrada");
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM items WHERE kind = ? AND published = 1 ORDER BY sort DESC, date DESC, created_at DESC",
  )
    .bind(kind)
    .all<ItemRow>();
  return c.json((await aplicar(c.env.DB, "item", c.req.query("lang"), results, (r) => r.id)).map(itemPublico));
});

// Arquivos das fontes do Google instaladas pelo painel (cópia no R2; o nome é conferido antes de buscar).
app.get("/fontes/:id/:arquivo", async (c) => {
  const { id, arquivo } = c.req.param();
  if (!/^[a-z0-9-]{1,80}$/.test(id) || !/^[a-z0-9-]{1,40}\.woff2$/.test(arquivo)) return fail(c, 404, "Fonte não encontrada");
  const obj = await c.env.MEDIA.get(`fontes/${id}/${arquivo}`);
  if (!obj) return fail(c, 404, "Fonte não encontrada");
  return new Response(obj.body, {
    headers: { "content-type": "font/woff2", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
  });
});

// Legenda da Mídia, mostrada embaixo da imagem nas matérias e páginas (vazia se não houver).
app.get("/media/:id/legenda", async (c) => {
  const r = await c.env.DB.prepare("SELECT legenda FROM media WHERE id = ?").bind(c.req.param("id")).first<{ legenda: string | null }>();
  return c.json({ legenda: r?.legenda ?? "" }, 200, { "cache-control": "public, max-age=300" });
});

app.get("/media/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[0-9a-f-]{36}$/.test(id)) return fail(c, 404, "Imagem não encontrada");
  const meta = await c.env.DB.prepare("SELECT mime, bytes, name FROM media WHERE id = ?")
    .bind(id)
    .first<{ mime: string; bytes: number; name: string | null }>();
  if (!meta) return fail(c, 404, "Imagem não encontrada");
  // Um intervalo só ("bytes=a-b", "a-" ou "-n"): o Safari exige isso para tocar áudio e vídeo, e todos usam para avançar.
  const m = /^bytes=(\d*)-(\d*)$/.exec(c.req.header("range") ?? "");
  let [inicio, fim, parcial] = [0, meta.bytes - 1, false];
  if (m && (m[1] || m[2])) {
    if (m[1]) [inicio, fim] = [Number(m[1]), m[2] ? Math.min(Number(m[2]), meta.bytes - 1) : meta.bytes - 1];
    else inicio = Math.max(0, meta.bytes - Number(m[2]));
    if (inicio > fim || inicio >= meta.bytes) return new Response(null, { status: 416, headers: { "content-range": `bytes */${meta.bytes}` } });
    parcial = true;
  }
  const obj = await c.env.MEDIA.get(id, parcial ? { range: { offset: inicio, length: fim - inicio + 1 } } : undefined);
  if (!obj) return fail(c, 404, "Imagem não encontrada");
  return new Response(obj.body, {
    status: parcial ? 206 : 200,
    headers: {
      "content-type": meta.mime, // tipo conferido pelos bytes no envio
      "content-length": String(fim - inicio + 1),
      "accept-ranges": "bytes",
      ...(parcial ? { "content-range": `bytes ${inicio}-${fim}/${meta.bytes}` } : {}),
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
      // Arquivo que não é imagem nunca abre como página: sempre baixa.
      ...(meta.mime.startsWith("image/") ? {} : { "content-disposition": disposicao(meta.name ?? "") }),
    },
  });
});

app.post("/contact", async (c) => {
  const data = await body(c, ContactInput);
  if (data instanceof Response) return data;
  if (!(await c.env.DB.prepare("SELECT 1 FROM paginas WHERE tipo = 'contato' AND published = 1").first())) return fail(c, 404, "Formulário desligado");
  if (await limited(c, "contact", 5, 60 * 60_000)) return fail(c, 429, "Muitas mensagens seguidas. Tente mais tarde.");
  if (data.website) return c.json({ ok: true }); // robô: finge que deu certo
  await c.env.DB.prepare("INSERT INTO messages (id, name, email, subject, body, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), data.name, data.email, data.subject, data.body, now())
    .run();
  await avisarPorEmail(
    c,
    `[${NOME_ASSUNTO[data.subject]}] ${data.name} pelo site`,
    `Assunto: ${NOME_ASSUNTO[data.subject]}\nNome: ${data.name}\nE-mail: ${data.email}\n\n${data.body}\n\n— Enviado pelo formulário de ${enderecoDoSite(c)}/contato`,
    data.email,
  );
  return c.json({ ok: true }, 201);
});

/** Endereço oficial do site; vazio (site do botão "Implantar"), vale o endereço por onde chegou o pedido. */
const enderecoDoSite = (c: Ctx) => c.env.SITE_URL || new URL(c.req.url).origin;

/** Aviso por e-mail depois da resposta (só com senha SMTP); se falhar, a mensagem já está salva no painel. */
async function avisarPorEmail(c: Ctx, assunto: string, texto: string, responderPara: string) {
  const env = c.env;
  const smtp = dadosSmtp(env, (await lerConfig(env.DB)).email);
  if (!smtp.pass) return;
  const dominio = new URL(enderecoDoSite(c)).hostname;
  c.executionCtx.waitUntil(
    enviarSmtp({
      host: smtp.host,
      porta: 465,
      usuario: smtp.user,
      senha: smtp.pass,
      de: smtp.user,
      para: smtp.para,
      dominio,
      mensagem: montarMensagem({ de: smtp.user, para: smtp.para, responderPara, assunto, texto, dominio }),
    }).catch((e) => console.error("e-mail do site", e)),
  );
}

// Formulário próprio (tipo "formulario"): os campos são os itens publicados da página; a resposta vira mensagem.
app.post("/formularios/:slug", async (c) => {
  const data = await body(c, FormularioInput);
  if (data instanceof Response) return data;
  const db = c.env.DB;
  const pg = await db.prepare("SELECT id, title FROM paginas WHERE slug = ? AND tipo = 'formulario' AND published = 1").bind(c.req.param("slug")).first<{ id: string; title: string }>();
  if (!pg) return fail(c, 404, "Formulário não encontrado");
  const { results: campos } = await db.prepare(`SELECT id, title, tipo, body, extra FROM items WHERE pagina_id = ? AND published = 1 ${ORDEM_ITENS}`).bind(pg.id).all<CampoForm>();
  const r = conferirRespostas(campos, data.campos);
  // Recusa antes de contar: quem erra um campo pode corrigir sem perder a vez (nada é gravado num envio recusado).
  if (!r.ok) return fail(c, 400, "Confira os campos", r.erros);
  if (await limited(c, "formulario", 5, 60 * 60_000)) return fail(c, 429, "Muitos envios seguidos. Tente mais tarde.");
  if (data.website) return c.json({ ok: true }); // robô: finge que deu certo
  const texto = `${pg.title}\n\n${r.linhas.map(([k, v]) => `${k}: ${v}`).join("\n")}`;
  await db.prepare("INSERT INTO messages (id, name, email, subject, body, created_at) VALUES (?, ?, ?, 'formulario', ?, ?)")
    .bind(crypto.randomUUID(), r.nome || pg.title, r.email, texto, now())
    .run();
  await avisarPorEmail(c, `[${pg.title}] resposta pelo site`, `${texto}\n\n— Enviado pelo formulário de ${enderecoDoSite(c)}/${c.req.param("slug")}`, r.email);
  return c.json({ ok: true }, 201);
});

// ---------- contas de autor (chamadas para publicação; ligar em config "contas") ----------
/** Ligadas quando a editora liga na configuração ou quando o site tem uma página de chamadas. */
const contasLigadas = async (c: Ctx) => (await lerConfig(c.env.DB)).contas.ativo || !!(await c.env.DB.prepare("SELECT 1 FROM paginas WHERE tipo = 'chamadas' LIMIT 1").first());
const CHAVES: Record<Provedor, (e: Env) => [string | undefined, string | undefined]> = {
  google: (e) => [e.GOOGLE_CLIENT_ID, e.GOOGLE_CLIENT_SECRET],
  microsoft: (e) => [e.MICROSOFT_CLIENT_ID, e.MICROSOFT_CLIENT_SECRET],
  orcid: (e) => [e.ORCID_CLIENT_ID, e.ORCID_CLIENT_SECRET],
};
const ligado = (c: Ctx, p: Provedor) => CHAVES[p](c.env).every(Boolean);
const temGoogle = (c: Ctx) => ligado(c, "google");
const contaAtual = (c: Ctx) => contaDaSessao(c.env.DB, getCookie(c, COOKIE_CONTA));
async function abrirSessaoConta(c: Ctx, contaId: string) {
  setCookie(c, COOKIE_CONTA, await criarSessao(c.env.DB, contaId), { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: DIAS_SESSAO * 86_400 });
}
/** E-mail para qualquer endereço (o link de entrar). Sem senha SMTP não sai; no computador (LOCAL_DEV) o link vai para o terminal. */
async function enviarEmail(c: Ctx, para: string, assunto: string, texto: string) {
  const smtp = dadosSmtp(c.env, (await lerConfig(c.env.DB)).email);
  if (!smtp.pass) {
    if (c.env.LOCAL_DEV === "1") console.log(`[e-mail para ${para}] ${assunto}\n${texto}`);
    return;
  }
  const dominio = new URL(enderecoDoSite(c)).hostname;
  c.executionCtx.waitUntil(
    enviarSmtp({ host: smtp.host, porta: 465, usuario: smtp.user, senha: smtp.pass, de: smtp.user, para, dominio, mensagem: montarMensagem({ de: smtp.user, para, assunto, texto, dominio }) }).catch((e) => console.error("e-mail da conta", e)),
  );
}

app.get("/conta/estado", async (c) => {
  const ativo = await contasLigadas(c);
  const conta = ativo ? await contaAtual(c) : null;
  const perfil = conta && (await lerPerfil(c.env.DB, conta.id));
  const provedores = Object.fromEntries((Object.keys(PROVEDORES) as Provedor[]).map((p) => [p, ativo && ligado(c, p)]));
  return c.json({ ativo, google: ativo && temGoogle(c), provedores, conta: conta && perfil ? { ...conta, ...perfil, completo: perfilCompleto(perfil) } : null });
});

const LinkInput = z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(200)), destino: z.string().max(300).optional() });
app.post("/conta/link", async (c) => {
  if (!(await contasLigadas(c))) return fail(c, 404, "Contas desligadas");
  const d = await body(c, LinkInput);
  if (d instanceof Response) return d;
  if (await limited(c, "conta-link", 5, 15 * 60_000)) return fail(c, 429, "Muitos pedidos seguidos. Espere 15 minutos.");
  const codigo = await pedirLink(c.env.DB, d.email, d.destino);
  const link = `${enderecoDoSite(c)}/conta/entrar?t=${codigo}`;
  await enviarEmail(c, d.email, "Seu link para entrar", `Para entrar no site, abra este link (vale por 15 minutos e uma vez só):\n\n${link}\n\nSe não foi você que pediu, ignore este e-mail.`);
  // Mesma resposta exista ou não a conta: ninguém descobre quem tem cadastro.
  return c.json({ ok: true });
});

app.post("/conta/entrar", async (c) => {
  if (!(await contasLigadas(c))) return fail(c, 404, "Contas desligadas");
  const d = await body(c, z.object({ token: z.string().max(100) }));
  if (d instanceof Response) return d;
  const l = await usarLink(c.env.DB, d.token);
  if (!l) return fail(c, 400, "Link inválido ou vencido. Peça outro.");
  const conta = await contaDoEmail(c.env.DB, l.email);
  if (l.liga) await ligarProvedor(c.env.DB, conta.id, l.liga);
  await abrirSessaoConta(c, conta.id);
  return c.json({ ok: true, destino: l.destino });
});

const SenhaNova = z.string().min(8, "A senha precisa de 8 caracteres ou mais").max(200);
// Dados do autor: obrigatórios para enviar texto (CPF conferido, titulação da lista); Lattes e ORCID opcionais.
const PerfilCampos = {
  nome: z.string().trim().min(2, "Escreva o seu nome completo").max(120),
  cpf: z.string().trim().max(20).refine(cpfValido, "CPF inválido").transform((v) => v.replace(/\D/g, "")),
  telefone: z.string().trim().min(8, "Escreva o telefone com DDD").max(30),
  instituicao: z.string().trim().min(2, "Escreva a sua instituição").max(200),
  titulacao: z.enum(TITULACOES, "Escolha a titulação"),
  lattes: z.union([z.literal(""), z.url().max(200).refine((u) => /^https?:\/\/(\w+\.)?lattes\.cnpq\.br\//.test(u), "Use o link do Lattes (lattes.cnpq.br)")]).default(""),
  orcid: z.union([z.literal(""), z.string().trim().regex(/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/, "ORCID no formato 0000-0000-0000-0000")]).default(""),
};
const CadastroInput = z.object({ ...PerfilCampos, email: z.string().trim().toLowerCase().pipe(z.email().max(200)), senha: SenhaNova, termos: z.literal(true, "Aceite os termos e a política de privacidade") });
/** Link de confirmação do e-mail (ao clicar, a conta fica confirmada e já entra). */
async function enviarConfirmacao(c: Ctx, email: string) {
  const link = `${enderecoDoSite(c)}/conta/entrar?t=${await pedirLink(c.env.DB, email, "/conta")}`;
  await enviarEmail(c, email, "Confirme o seu e-mail", `Para confirmar o seu cadastro e entrar, abra este link (vale por 15 minutos e uma vez só):\n\n${link}\n\nSe não foi você, ignore este e-mail.`);
}

app.post("/conta/cadastro", async (c) => {
  if (!(await contasLigadas(c))) return fail(c, 404, "Contas desligadas");
  const d = await body(c, CadastroInput);
  if (d instanceof Response) return d;
  if (await limited(c, "conta-link", 5, 15 * 60_000)) return fail(c, 429, "Muitos pedidos seguidos. Espere 15 minutos.");
  const ja = await c.env.DB.prepare("SELECT id, confirmado FROM contas WHERE email = ?").bind(d.email).first<{ id: string; confirmado: number }>();
  if (ja?.confirmado) return fail(c, 409, "Este e-mail já tem cadastro. Entre ou use \u201cesqueci a senha\u201d.");
  const hash = await hashPassword(d.senha);
  const id = ja?.id ?? crypto.randomUUID();
  if (!ja) await c.env.DB.prepare("INSERT INTO contas (id, email, created_at, updated_at) VALUES (?, ?, ?, ?)").bind(id, d.email, now(), now()).run();
  await c.env.DB.prepare("UPDATE contas SET nome = ?, senha_hash = ?, cpf = ?, telefone = ?, instituicao = ?, titulacao = ?, lattes = ?, orcid = ?, termos_em = ?, updated_at = ? WHERE id = ?")
    .bind(d.nome, hash, d.cpf, d.telefone, d.instituicao, d.titulacao, d.lattes, d.orcid, now(), now(), id)
    .run();
  await enviarConfirmacao(c, d.email);
  return c.json({ ok: true });
});

app.post("/conta/login", async (c) => {
  if (!(await contasLigadas(c))) return fail(c, 404, "Contas desligadas");
  const d = await body(c, z.object({ email: z.string().trim().toLowerCase().max(200), senha: z.string().min(1).max(200) }));
  if (d instanceof Response) return d;
  if (await limited(c, "conta-login", 8, 15 * 60_000)) return fail(c, 429, "Muitas tentativas. Espere 15 minutos.");
  if (await emailTravado(c, "conta-email", d.email)) return fail(c, 429, "Muitas tentativas para este e-mail. Espere uma hora e tente de novo.");
  const k = await c.env.DB.prepare("SELECT id, senha_hash, confirmado FROM contas WHERE email = ?").bind(d.email).first<{ id: string; senha_hash: string | null; confirmado: number }>();
  // Sempre confere um hash (mesmo sem conta), para o tempo de resposta não revelar quais e-mails estão cadastrados.
  const senhaOk = await verifyPassword(d.senha, k?.senha_hash ?? DUMMY_HASH);
  if (!k?.senha_hash || !senhaOk) {
    await anotarErro(c, "conta-email", d.email);
    return fail(c, 401, "E-mail ou senha incorretos");
  }
  await limparErros(c, "conta-email", d.email);
  if (!k.confirmado) {
    await enviarConfirmacao(c, d.email);
    return fail(c, 403, "Confirme o seu e-mail: mandamos o link de novo.");
  }
  await abrirSessaoConta(c, k.id);
  return c.json({ ok: true });
});

app.put("/conta/senha", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const d = await body(c, z.object({ senha: SenhaNova }));
  if (d instanceof Response) return d;
  await c.env.DB.prepare("UPDATE contas SET senha_hash = ?, confirmado = 1, updated_at = ? WHERE id = ?").bind(await hashPassword(d.senha), now(), conta.id).run();
  return c.json({ ok: true });
});

// Google, Microsoft e ORCID. Botão de provedor sem chaves volta à tela de entrar com aviso.
const COOKIE_VINCULO = "__Host-wp_vinculo";
for (const p of Object.keys(PROVEDORES) as Provedor[]) {
  const volta = (c: Ctx) => `${enderecoDoSite(c)}/api/conta/${p}/volta`;
  app.get(`/conta/${p}`, async (c) => {
    if (!(await contasLigadas(c))) return fail(c, 404, "Contas desligadas");
    if (!ligado(c, p)) return c.redirect(`/conta/entrar?erro=desligado-${p}`, 302);
    const ida = await idaAoGoogle();
    setCookie(c, COOKIE_OAUTH, [ida.state, ida.verificador, destinoSeguro(c.req.query("destino"))].join("|"), { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: 600 });
    return c.redirect(urlDoProvedor(p, { clientId: CHAVES[p](c.env)[0]!, volta: volta(c), state: ida.state, desafio: ida.desafio }), 302);
  });
  app.get(`/conta/${p}/volta`, async (c) => {
    const [state, verificador, destino] = (getCookie(c, COOKIE_OAUTH) ?? "").split("|");
    deleteCookie(c, COOKIE_OAUTH, { path: "/", secure: true });
    const recusa = () => c.redirect(`/conta/entrar?erro=${p}`, 302);
    const code = c.req.query("code");
    if (!(await contasLigadas(c)) || !ligado(c, p) || !state || !verificador || !code || c.req.query("state") !== state) return recusa();
    const [clientId, segredo] = CHAVES[p](c.env);
    const g = await voltaDoProvedor(p, { clientId: clientId!, segredo: segredo!, volta: volta(c), code, verificador });
    if (!g) return recusa();
    const ja = await contaDoProvedor(c.env.DB, p, g.sub);
    const conta = ja ?? (g.email && p === "google" ? await contaDoEmail(c.env.DB, g.email, { sub: g.sub, nome: g.nome }) : null);
    if (conta) {
      await abrirSessaoConta(c, conta.id);
      return c.redirect(destinoSeguro(destino), 302);
    }
    // Sem e-mail garantido pelo provedor: a pessoa informa o e-mail e confirma pelo link (uma vez só).
    const codigo = await pedirLink(c.env.DB, "", destino, { provedor: p, sub: g.sub, nome: g.nome, sugestao: g.sugestao });
    setCookie(c, COOKIE_VINCULO, codigo, { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: 900 });
    return c.redirect("/conta/entrar?vincular=1", 302);
  });
}

const vinculoPendente = async (c: Ctx, apagar: boolean) => {
  const codigo = getCookie(c, COOKIE_VINCULO);
  if (!codigo || !/^[A-Za-z0-9_-]{43}$/.test(codigo)) return null;
  const sql = apagar ? "DELETE FROM contas_links WHERE token_hash = ? AND email = '' RETURNING liga, destino, expires_at" : "SELECT liga, destino, expires_at FROM contas_links WHERE token_hash = ? AND email = ''";
  const r = await c.env.DB.prepare(sql).bind(await sha256(codigo)).first<{ liga: string; destino: string; expires_at: string }>();
  return r && r.expires_at > now() ? { liga: JSON.parse(r.liga) as Liga & { sugestao?: string }, destino: r.destino } : null;
};
app.get("/conta/vincular", async (c) => {
  const v = await vinculoPendente(c, false);
  if (!v) return fail(c, 404, "Entre de novo pelo botão.");
  return c.json({ provedor: v.liga.provedor, nome: v.liga.nome, email: v.liga.sugestao ?? "" });
});
app.post("/conta/vincular", async (c) => {
  const d = await body(c, z.object({ email: z.string().trim().toLowerCase().pipe(z.email().max(200)) }));
  if (d instanceof Response) return d;
  if (await limited(c, "conta-link", 5, 15 * 60_000)) return fail(c, 429, "Muitos pedidos seguidos. Espere 15 minutos.");
  const v = await vinculoPendente(c, true);
  if (!v) return fail(c, 400, "Entre de novo pelo botão.");
  deleteCookie(c, COOKIE_VINCULO, { path: "/", secure: true });
  const { provedor, sub, nome } = v.liga;
  const link = `${enderecoDoSite(c)}/conta/entrar?t=${await pedirLink(c.env.DB, d.email, v.destino, { provedor, sub, nome })}`;
  await enviarEmail(c, d.email, "Confirme o seu e-mail", `Para confirmar o seu e-mail e entrar, abra este link (vale por 15 minutos e uma vez só):\n\n${link}\n\nSe não foi você, ignore este e-mail.`);
  return c.json({ ok: true });
});

app.post("/conta/sair", async (c) => {
  const codigo = getCookie(c, COOKIE_CONTA);
  if (codigo) await encerrarSessao(c.env.DB, codigo);
  deleteCookie(c, COOKIE_CONTA, { path: "/", secure: true });
  return c.json({ ok: true });
});

app.put("/conta/perfil", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  // Só o nome é obrigatório aqui; o que vier é conferido e junta com o que a conta já tem.
  const { nome, cpf, telefone, instituicao, titulacao, lattes, orcid } = PerfilCampos;
  const d = await body(c, z.object({ nome, cpf: cpf.optional(), telefone: telefone.optional(), instituicao: instituicao.optional(), titulacao: titulacao.optional(), lattes: lattes.optional(), orcid: orcid.optional(), termos: z.boolean().optional() }));
  if (d instanceof Response) return d;
  const atual = (await lerPerfil(c.env.DB, conta.id))!;
  const { termos, ...vieram } = d;
  const n = { ...atual, ...Object.fromEntries(Object.entries(vieram).filter(([, v]) => v !== undefined)) } as typeof atual;
  await c.env.DB.prepare("UPDATE contas SET nome = ?, cpf = ?, telefone = ?, instituicao = ?, titulacao = ?, lattes = ?, orcid = ?, termos_em = ?, updated_at = ? WHERE id = ?")
    .bind(n.nome, n.cpf, n.telefone, n.instituicao, n.titulacao, n.lattes, n.orcid, atual.termos_em ?? (termos ? now() : null), now(), conta.id)
    .run();
  return c.json({ ok: true });
});

app.post("/conta/apagar", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  await apagarConta(c.env.DB, c.env.MEDIA, conta.id);
  deleteCookie(c, COOKIE_CONTA, { path: "/", secure: true });
  return c.json({ ok: true });
});

// ---------- envio de textos para chamadas (autores) e leitura (organizadores) ----------
const MAX_WORD = 10_000_000;
const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const SubmissaoInput = z.object({
  item: z.string().min(1).max(64),
  titulo: z.string().trim().min(1, "Escreva o título").max(300),
  resumo: z.string().trim().min(1, "Escreva o resumo").max(5000),
  coautores: z.string().trim().max(500).default(""),
});

/** Lê o envio (formulário com o arquivo Word): tamanho, limite de envios, arquivo conferido e convertido. */
async function lerEnvio(c: Ctx, opcional = false) {
  const tam = Number(c.req.header("content-length") ?? NaN);
  if (!(tam <= MAX_WORD + 100_000)) return fail(c, 413, "Arquivo acima de 10 MB");
  // Organizador (opcional = livro) já foi conferido; o limite é para os envios dos autores.
  if (!opcional && (await limited(c, "submissao", 10, 60 * 60_000))) return fail(c, 429, "Muitos envios seguidos. Espere uma hora.");
  const f = await c.req.formData().catch(() => null);
  if (!f) return fail(c, 400, "Envio inválido");
  const arq = f.get("arquivo");
  const word = await (async () => {
    if (!(arq instanceof File) || arq.size === 0) return opcional ? null : fail(c, 400, "Anexe o texto em Word (.docx)");
    if (arq.size > MAX_WORD) return fail(c, 413, "Arquivo acima de 10 MB");
    const bytes = new Uint8Array(await arq.arrayBuffer());
    if (!ehDocx(bytes)) return fail(c, 415, "Envie o texto em Word (.docx)");
    try {
      return { bytes, html: docxParaHtml(bytes), nome: (arq.name || "texto.docx").replace(/[^\p{L}\p{N} ._()-]/gu, "").slice(-120) || "texto.docx" };
    } catch {
      return fail(c, 415, "Não foi possível ler este arquivo Word");
    }
  })();
  return { f, word };
}

app.post("/conta/submissoes", async (c) => {
  if (!(await contasLigadas(c))) return fail(c, 404, "Contas desligadas");
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta para enviar");
  if (!perfilCompleto((await lerPerfil(c.env.DB, conta.id))!)) return fail(c, 400, "Complete o seu cadastro (Minha área) antes de enviar o texto");
  const env = await lerEnvio(c);
  if (env instanceof Response) return env;
  const { f, word } = env;
  const d = SubmissaoInput.safeParse({ item: f.get("item"), titulo: f.get("titulo"), resumo: f.get("resumo"), coautores: f.get("coautores") ?? "" });
  if (!d.success) return fail(c, 400, d.error.issues[0]?.message ?? "Dados inválidos");
  const chamada = await lerChamada(c.env.DB, d.data.item);
  if (!chamada) return fail(c, 404, "Chamada não encontrada");
  if (!chamadaAberta(chamada.date)) return fail(c, 400, "As inscrições desta chamada estão encerradas");
  if (word instanceof Response) return word;
  const { bytes, html, nome } = word!; // obrigatório aqui (lerEnvio sem "opcional")
  const id = crypto.randomUUID();
  const chave = `submissoes/${id}/1.docx`;
  await c.env.MEDIA.put(chave, bytes, { httpMetadata: { contentType: MIME_DOCX } });
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO submissoes (id, item_id, conta_id, titulo, resumo, coautores, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, chamada.id, conta.id, d.data.titulo, d.data.resumo, d.data.coautores, now(), now()),
    c.env.DB.prepare("INSERT INTO submissoes_versoes (id, submissao_id, numero, arquivo, nome, bytes, html, created_at) VALUES (?, ?, 1, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), id, chave, nome, bytes.byteLength, html, now()),
  ]);
  // Aviso aos organizadores da chamada (sem organizadores, vai para o e-mail de avisos da editora).
  const para = organizadoresDe(chamada.extra);
  const destinos = para.length ? para : [dadosSmtp(c.env, (await lerConfig(c.env.DB)).email).para].filter(Boolean);
  const texto = `Chegou um texto novo na chamada "${chamada.title}".\n\nTítulo: ${d.data.titulo}\nAutor(a): ${conta.nome || conta.email}${d.data.coautores ? `\nCoautores: ${d.data.coautores}` : ""}\n\nPara ler e avaliar, entre em ${enderecoDoSite(c)}/conta`;
  for (const e of destinos) await enviarEmail(c, e, `Novo texto: ${d.data.titulo}`, texto);
  return c.json({ ok: true, id });
});

app.get("/conta/submissoes", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const { results } = await c.env.DB.prepare(
    "SELECT s.id, s.titulo, s.situacao, s.created_at AS enviado, s.updated_at AS atualizado, coalesce(i.title, '') AS chamada FROM submissoes s LEFT JOIN items i ON i.id = s.item_id WHERE s.conta_id = ? ORDER BY s.created_at DESC",
  )
    .bind(conta.id)
    .all();
  return c.json(results);
});

/** Chamadas que esta conta organiza (o e-mail dela está na chamada). */
/** Organiza a chamada: editor e admin, todas; organizador, as que têm o e-mail dele; autor, nenhuma. */
const organizaChamada = (conta: Conta, extra: string) =>
  nivel(conta.papel) >= nivel("editor") || (conta.papel === "organizador" && organizadoresDe(extra).includes(conta.email));
async function chamadasDoOrganizador(db: D1Database, conta: Conta) {
  if (nivel(conta.papel) < nivel("organizador")) return [];
  const { results } = await db
    .prepare("SELECT i.id, i.title, i.date, i.extra FROM items i JOIN paginas p ON p.id = i.pagina_id WHERE p.tipo = 'chamadas'")
    .all<{ id: string; title: string; date: string; extra: string }>();
  return results.filter((r) => organizaChamada(conta, r.extra));
}

app.get("/conta/organizacao", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const chamadas = await chamadasDoOrganizador(c.env.DB, conta);
  const out = [];
  for (const ch of chamadas) {
    const { results } = await c.env.DB.prepare(
      "SELECT s.id, s.titulo, s.situacao, s.created_at AS enviado, k.nome AS autor, k.email, (SELECT status FROM pedidos p WHERE p.submissao_id = s.id ORDER BY p.status = 'pago' DESC LIMIT 1) AS pagamento FROM submissoes s JOIN contas k ON k.id = s.conta_id WHERE s.item_id = ? ORDER BY s.created_at",
    )
      .bind(ch.id)
      .all();
    const cobra = (cobrancaDe(ch.extra)?.valor ?? 0) > 0;
    // noLivro: aprovado e, se a chamada cobra, pago (pagamento antes do livro).
    out.push({ id: ch.id, titulo: ch.title, prazo: ch.date, submissoes: results.map((s) => ({ ...s, noLivro: s.situacao === "aprovado" && (!cobra || s.pagamento === "pago") })) });
  }
  return c.json(out);
});

const LivroInput = z.object({
  ordem: z.array(z.string().max(64)).min(1, "Escolha os textos do livro").max(500),
  subtitulo: z.string().trim().max(300).default(""),
  organizadores: z.string().trim().max(500).default(""),
  nota: z.string().max(50_000).default(""),
  prefacio: z.string().max(50_000).default(""),
  tituloOrganizadores: z.string().trim().max(300).default(""),
  autoresOrganizadores: z.string().trim().max(500).default(""),
});

/** Livro final em Word: textos aprovados (e pagos, se a chamada cobra) na ordem do organizador; "organizadores" na ordem marca o artigo enviado junto. */
app.post("/conta/organizacao/:item/livro", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const ch = (await chamadasDoOrganizador(c.env.DB, conta)).find((x) => x.id === c.req.param("item"));
  if (!ch) return fail(c, 404, "Chamada não encontrada");
  const env = await lerEnvio(c, true);
  if (env instanceof Response) return env;
  const word = env.word;
  if (word instanceof Response) return word;
  let bruto: unknown;
  try {
    bruto = JSON.parse(String(env.f.get("dados") ?? ""));
  } catch {
    return fail(c, 400, "Envio inválido");
  }
  const d = LivroInput.safeParse(bruto);
  if (!d.success) return fail(c, 400, d.error.issues[0]?.message ?? "Dados inválidos");
  const { ordem } = d.data;
  if (new Set(ordem).size !== ordem.length) return fail(c, 400, "Texto repetido na ordem");
  const cobra = (cobrancaDe(ch.extra)?.valor ?? 0) > 0;
  const { results } = await c.env.DB.prepare(
    "SELECT s.id, s.titulo, s.coautores, k.nome, k.email, (SELECT html FROM submissoes_versoes v WHERE v.submissao_id = s.id ORDER BY v.numero DESC LIMIT 1) AS html FROM submissoes s JOIN contas k ON k.id = s.conta_id WHERE s.item_id = ? AND s.situacao = 'aprovado'" +
      (cobra ? " AND EXISTS (SELECT 1 FROM pedidos p WHERE p.submissao_id = s.id AND p.status = 'pago')" : ""),
  )
    .bind(ch.id)
    .all<{ id: string; titulo: string; coautores: string; nome: string; email: string; html: string | null }>();
  const prontos = new Map(results.map((r) => [r.id, r]));
  const capitulos = [];
  for (const id of ordem) {
    if (id === "organizadores") {
      if (!word) return fail(c, 400, "Anexe o artigo dos organizadores em Word (.docx)");
      capitulos.push({ titulo: d.data.tituloOrganizadores || "Artigo dos organizadores", autores: d.data.autoresOrganizadores || d.data.organizadores, html: word.html });
      continue;
    }
    const r = prontos.get(id);
    if (!r) return fail(c, 400, cobra ? "Só entram textos aprovados e pagos" : "Só entram textos aprovados");
    capitulos.push({ titulo: r.titulo, autores: [r.nome || r.email, r.coautores].filter(Boolean).join(", "), html: r.html ?? "" });
  }
  const bytes = montarLivro({ titulo: ch.title, subtitulo: d.data.subtitulo, organizadores: d.data.organizadores, nota: d.data.nota, prefacio: d.data.prefacio, capitulos });
  const nome = `${ch.title.replace(/[^\p{L}\p{N} ._-]/gu, "").trim().slice(0, 80) || "livro"}.docx`;
  return new Response(bytes as Uint8Array<ArrayBuffer>, {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "content-disposition": `attachment; filename="livro.docx"; filename*=UTF-8''${encodeURIComponent(nome)}`,
      "cache-control": "no-store",
    },
  });
});

type Versao = { id: string; numero: number; arquivo: string; nome: string; html: string; decisao: string; parecer: string; created_at: string };
type Resposta = { id: string; nota_id: string; autor: string; papel: string; texto: string; created_at: string };
type Nota = { id: string; p: number; inicio: number; fim: number; trecho: string; comentario: string; autor: string; tipo: string; sugestao: string; estado: string; created_at: string; respostas: Resposta[] };
const notasDa = async (db: D1Database, versaoId: string) => {
  const [notas, resp] = await db.batch([
    db.prepare("SELECT id, p, inicio, fim, trecho, comentario, autor, tipo, sugestao, estado, created_at FROM submissoes_notas WHERE versao_id = ? ORDER BY p, inicio, fim"),
    db.prepare("SELECT r.id, r.nota_id, r.autor, r.papel, r.texto, r.created_at FROM submissoes_respostas r JOIN submissoes_notas n ON n.id = r.nota_id WHERE n.versao_id = ? ORDER BY r.created_at, r.rowid"),
  ].map((q) => q.bind(versaoId)));
  const rs = resp!.results as Resposta[];
  return (notas!.results as Omit<Nota, "respostas">[]).map((n) => ({ ...n, respostas: rs.filter((r) => r.nota_id === n.id) }));
};

/** Texto que a conta pode ver: o próprio (autor) ou de uma chamada que organiza (organizador). */
async function textoDaConta(db: D1Database, conta: Conta, id: string) {
  const s = await db
    .prepare("SELECT s.*, k.nome AS autor, k.email, coalesce(i.title, '') AS chamada, coalesce(i.extra, '{}') AS extra FROM submissoes s JOIN contas k ON k.id = s.conta_id LEFT JOIN items i ON i.id = s.item_id WHERE s.id = ?")
    .bind(id)
    .first<{ id: string; conta_id: string; titulo: string; resumo: string; coautores: string; situacao: string; autor: string; email: string; chamada: string; extra: string; created_at: string }>();
  if (!s) return null;
  const papel = organizaChamada(conta, s.extra) ? "organizador" : s.conta_id === conta.id ? "autor" : null;
  if (!papel) return null;
  const v = await db
    .prepare("SELECT id, numero, arquivo, nome, html, decisao, parecer, created_at FROM submissoes_versoes WHERE submissao_id = ? ORDER BY numero DESC LIMIT 1")
    .bind(id)
    .first<Versao>();
  return { s, v, papel: papel as "autor" | "organizador" };
}

app.get("/conta/submissoes/:id", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id"));
  if (!t) return fail(c, 404, "Texto não encontrado");
  const { s, v, papel } = t;
  // Grifos da versão atual: o organizador sempre vê; o autor só depois da decisão (antes são rascunho).
  const notas = v && (papel === "organizador" || v.decisao) ? await notasDa(c.env.DB, v.id) : [];
  const { results: rodadas } = await c.env.DB.prepare(
    "SELECT numero, decisao, parecer, created_at AS enviado, decidido_at AS decidido, (SELECT count(*) FROM submissoes_notas n WHERE n.versao_id = v.id) AS notas FROM submissoes_versoes v WHERE submissao_id = ? AND decisao != '' ORDER BY numero DESC",
  )
    .bind(s.id)
    .all();
  const pedido = await c.env.DB.prepare("SELECT status, valor, adicionais, endereco, pago_at AS pago FROM pedidos WHERE submissao_id = ? ORDER BY status = 'pago' DESC, updated_at DESC LIMIT 1")
    .bind(s.id)
    .first<{ status: string; valor: number; adicionais: number; endereco: string; pago: string | null }>();
  return c.json({
    id: s.id, titulo: s.titulo, resumo: s.resumo, coautores: s.coautores, situacao: s.situacao, chamada: s.chamada, autor: s.autor, email: s.email, enviado: s.created_at, versao: v?.numero ?? 0, html: v?.html ?? "", papel, notas, rodadas,
    cobranca: cobrancaDe(s.extra),
    pedido: pedido ? { ...pedido, endereco: JSON.parse(pedido.endereco) as unknown } : null,
  });
});

app.get("/conta/submissoes/:id/arquivo", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id"));
  if (!t) return fail(c, 404, "Texto não encontrado");
  // ?versao=n (padrão: a atual). Com grifos (organizador sempre; autor depois da decisão), sai o Word comentado.
  const n = Number(c.req.query("versao") ?? t.v?.numero);
  const v = await c.env.DB.prepare("SELECT id, numero, arquivo, nome, decisao FROM submissoes_versoes WHERE submissao_id = ? AND numero = ?").bind(t.s.id, n).first<Versao>();
  const obj = v && (await c.env.MEDIA.get(v.arquivo));
  if (!v || !obj) return fail(c, 404, "Texto não encontrado");
  const notas = t.papel === "organizador" || v.decisao ? await notasDa(c.env.DB, v.id) : [];
  let corpo: BodyInit = obj.body;
  let nome = v.nome;
  if (notas.length) {
    corpo = comentarDocx(new Uint8Array(await obj.arrayBuffer()), notas, now().replace(/\.\d+Z$/, "Z")) as Uint8Array<ArrayBuffer>;
    nome = nome.replace(/(\.docx)?$/i, " - comentado.docx");
  }
  return new Response(corpo, {
    headers: { "content-type": MIME_DOCX, "content-disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`, "cache-control": "private, no-store", "x-content-type-options": "nosniff" },
  });
});

// ---------- avaliação: grifos, decisão do organizador e nova versão do autor ----------
/** O texto como organizador, com a versão atual ainda sem decisão (senão responde o erro). */
async function paraAvaliar(c: Ctx) {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id") ?? "");
  if (!t || t.papel !== "organizador" || !t.v) return fail(c, 404, "Texto não encontrado");
  if (t.v.decisao) return fail(c, 409, "Esta versão já foi avaliada");
  return { conta, ...t, v: t.v };
}

// Comentário (grifo + texto) ou sugestão de troca como no Word: trecho -> sugestao ('' exclui; trecho '' com inicio = fim inclui).
const NotaInput = z
  .object({
    tipo: z.enum(["comentario", "troca"]).default("comentario"),
    p: z.number().int().min(0).max(100_000),
    inicio: z.number().int().min(0),
    fim: z.number().int().min(0),
    trecho: z.string().max(5000),
    sugestao: z.string().max(5000).default(""),
    comentario: z.string().trim().max(3000).default(""),
  })
  .refine((d) => (d.tipo === "comentario" ? d.comentario.length > 0 : true), "Escreva o comentário")
  .refine((d) => (d.tipo === "comentario" ? d.fim > d.inicio && d.trecho.length > 0 : d.fim >= d.inicio && (d.trecho || d.sugestao) && d.sugestao !== d.trecho), "A sugestão precisa mudar o texto")
  .transform((d) => ({ ...d, sugestao: d.tipo === "troca" ? d.sugestao : "" }));
app.post("/conta/submissoes/:id/notas", async (c) => {
  const a = await paraAvaliar(c);
  if (a instanceof Response) return a;
  const d = await body(c, NotaInput);
  if (d instanceof Response) return d;
  // O trecho tem de ser o que está no texto naquela posição (o navegador manda; o servidor confere).
  const bloco = textoDoBloco(a.v.html, d.p);
  if (bloco === null || d.fim > bloco.length || bloco.slice(d.inicio, d.fim) !== d.trecho) return fail(c, 400, "O trecho não confere com o texto. Selecione de novo.");
  if (((await c.env.DB.prepare("SELECT count(*) AS n FROM submissoes_notas WHERE versao_id = ?").bind(a.v.id).first<{ n: number }>())?.n ?? 0) >= 500) return fail(c, 409, "Limite de 500 comentários");
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO submissoes_notas (id, versao_id, p, inicio, fim, trecho, comentario, autor, tipo, sugestao, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, a.v.id, d.p, d.inicio, d.fim, d.trecho, d.comentario, a.conta.nome || a.conta.email, d.tipo, d.sugestao, now())
    .run();
  return c.json({ ok: true, id });
});

app.delete("/conta/submissoes/:id/notas/:nota", async (c) => {
  const a = await paraAvaliar(c);
  if (a instanceof Response) return a;
  await c.env.DB.prepare("DELETE FROM submissoes_notas WHERE id = ? AND versao_id = ?").bind(c.req.param("nota"), a.v.id).run();
  return c.json({ ok: true });
});

const DECISOES = { recusado: "Recusado", aprovado_modificacoes: "Aprovado com modificações", aprovado: "Aprovado" } as const;
app.post("/conta/submissoes/:id/decisao", async (c) => {
  const a = await paraAvaliar(c);
  if (a instanceof Response) return a;
  const d = await body(c, z.object({ decisao: z.enum(["recusado", "aprovado_modificacoes", "aprovado"]), parecer: z.string().trim().max(10_000) }));
  if (d instanceof Response) return d;
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE submissoes_versoes SET decisao = ?, parecer = ?, decidido_at = ? WHERE id = ?").bind(d.decisao, d.parecer, now(), a.v.id),
    c.env.DB.prepare("UPDATE submissoes SET situacao = ?, updated_at = ? WHERE id = ?").bind(d.decisao, now(), a.s.id),
  ]);
  const proximo = d.decisao === "aprovado_modificacoes" ? "\n\nVeja os trechos grifados e os comentários, baixe o Word comentado e envie a versão corrigida pela plataforma." : "";
  await enviarEmail(
    c,
    a.s.email,
    `Resposta sobre o seu texto: ${DECISOES[d.decisao]}`,
    `Seu texto "${a.s.titulo}" (chamada "${a.s.chamada}") foi avaliado: ${DECISOES[d.decisao]}.${d.parecer ? `\n\nParecer dos organizadores:\n${d.parecer}` : ""}${proximo}\n\nVeja em ${enderecoDoSite(c)}/conta/textos/${a.s.id}`,
  );
  return c.json({ ok: true });
});

// ---------- IA: revisão ortográfica do texto enviado (vira sugestões de troca, como as do organizador) ----------
const AUTOR_IA = "Revisão automática (IA)";
app.post("/conta/submissoes/:id/ortografia", async (c) => {
  const a = await paraAvaliar(c);
  if (a instanceof Response) return a;
  if (!(await temIA(c.env))) return fail(c, 409, "Cadastre uma chave de IA no painel (Ferramentas → IA) para usar a revisão automática");
  if (await limited(c, `ortografia:${a.v.id}`, 3, DAY)) return fail(c, 429, "A revisão automática já rodou neste texto hoje");
  const ja = new Set((await notasDa(c.env.DB, a.v.id)).map((n) => `${n.p}:${n.inicio}:${n.fim}`));
  let total = 0;
  for (const bloco of blocosParaRevisar(a.v.html).slice(0, 8)) {
    const r = await perguntarIA(c.env, PROMPT_ORTOGRAFIA, bloco, { maxTokens: 4000, timeoutMs: 60_000 });
    if (!r) continue;
    for (const g of sugestoesValidas(a.v.html, r)) {
      if (ja.has(`${g.p}:${g.inicio}:${g.fim}`)) continue;
      ja.add(`${g.p}:${g.inicio}:${g.fim}`);
      await c.env.DB.prepare("INSERT INTO submissoes_notas (id, versao_id, p, inicio, fim, trecho, comentario, autor, tipo, sugestao, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'troca', ?, ?)")
        .bind(crypto.randomUUID(), a.v.id, g.p, g.inicio, g.fim, g.trecho, g.motivo, AUTOR_IA, g.sugestao, now())
        .run();
      total++;
    }
  }
  return c.json({ ok: true, sugestoes: total });
});

// ---------- IA: assistente do botão de WhatsApp (conversa curta antes de ir para o WhatsApp) ----------
const FalaInput = z.object({ de: z.enum(["pessoa", "site"]), texto: z.string().trim().min(1).max(1000) });
app.get("/assistente", async (c) => c.json({ ia: await temIA(c.env) }));
app.post("/assistente", async (c) => {
  const d = await body(c, z.object({ falas: z.array(FalaInput).min(1).max(20) }));
  if (d instanceof Response) return d;
  if (await limited(c, "assistente", 30, 60 * 60_000)) return fail(c, 429, "Muitas mensagens seguidas. Continue pelo WhatsApp.");
  const site = JSON.parse((await c.env.DB.prepare("SELECT data FROM pages WHERE key = 'site'").first<{ data: string }>())?.data ?? "{}") as Record<string, string>;
  const { results: servicos } = await c.env.DB.prepare("SELECT i.title FROM items i JOIN paginas p ON p.id = i.pagina_id WHERE p.tipo = 'servicos' AND p.published = 1 LIMIT 20").all<{ title: string }>();
  const { results: chamadas } = await c.env.DB.prepare("SELECT i.title, i.date, i.slug, p.slug AS pagina FROM items i JOIN paginas p ON p.id = i.pagina_id WHERE p.tipo = 'chamadas' AND p.published = 1 AND i.date >= date('now') LIMIT 10").all<{ title: string; date: string; slug: string; pagina: string }>();
  const contato = [site.telefone && `telefone ${site.telefone}`, site.whatsapp && `WhatsApp ${site.whatsapp}`, site.email && `e-mail ${site.email}`, site.horario && `horário: ${site.horario.replace(/\n/g, "; ")}`].filter(Boolean).join(", ");
  const system = promptAssistente({
    nome: site.name ?? "",
    descricao: [site.tagline, site.intro].filter(Boolean).join(" "),
    contato,
    servicos: servicos.map((s) => s.title),
    chamadas: chamadas.map((x) => `${x.title} (inscrições até ${x.date.split("-").reverse().join("/")}, ${enderecoDoSite(c)}/${x.pagina}/${x.slug})`),
  });
  const texto = await perguntarIA(c.env, system, conversaParaTexto(d.falas as Fala[]), { maxTokens: 400, timeoutMs: 25_000 });
  if (!texto) return fail(c, 502, "O atendimento automático não respondeu. Continue pelo WhatsApp.");
  return c.json({ texto: texto.replace(/[*#_`]/g, "").slice(0, 1200) });
});

// ---------- revisão como no Word: respostas, aceitar/recusar sugestões e nova versão gerada sozinha ----------
/** Nota da versão atual que a conta pode ver (o autor só depois da decisão). */
async function notaDoTexto(c: Ctx) {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id") ?? "");
  if (!t || !t.v || (t.papel === "autor" && !t.v.decisao)) return fail(c, 404, "Texto não encontrado");
  const n = await c.env.DB.prepare("SELECT id, tipo, estado FROM submissoes_notas WHERE id = ? AND versao_id = ?").bind(c.req.param("nota") ?? "", t.v.id).first<{ id: string; tipo: string; estado: string }>();
  if (!n) return fail(c, 404, "Comentário não encontrado");
  return { conta, ...t, v: t.v, n };
}

app.post("/conta/submissoes/:id/notas/:nota/respostas", async (c) => {
  const a = await notaDoTexto(c);
  if (a instanceof Response) return a;
  const d = await body(c, z.object({ texto: z.string().trim().min(1, "Escreva a resposta").max(3000) }));
  if (d instanceof Response) return d;
  const id = crypto.randomUUID();
  await c.env.DB.prepare("INSERT INTO submissoes_respostas (id, nota_id, autor, papel, texto, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, a.n.id, a.conta.nome || a.conta.email, a.papel, d.texto, now()).run();
  return c.json({ ok: true, id });
});

for (const [rota, estado] of [["aceitar", "aceita"], ["recusar", "recusada"], ["reabrir", "aberta"]] as const)
  app.post(`/conta/submissoes/:id/notas/:nota/${rota}`, async (c) => {
    const a = await notaDoTexto(c);
    if (a instanceof Response) return a;
    if (a.papel !== "autor" || a.n.tipo !== "troca") return fail(c, 404, "Sugestão não encontrada");
    if (a.s.situacao !== "aprovado_modificacoes") return fail(c, 409, "Só dá para aceitar ou recusar quando os organizadores pedem modificações");
    await c.env.DB.prepare("UPDATE submissoes_notas SET estado = ?, decidido_at = ? WHERE id = ?").bind(estado, estado === "aberta" ? null : now(), a.n.id).run();
    return c.json({ ok: true });
  });

app.post("/conta/submissoes/:id/concluir", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id"));
  if (!t || t.papel !== "autor" || !t.v) return fail(c, 404, "Texto não encontrado");
  if (t.s.situacao !== "aprovado_modificacoes") return fail(c, 409, "Nova versão só quando os organizadores pedem modificações");
  const notas = await notasDa(c.env.DB, t.v.id);
  if (notas.some((n) => n.tipo === "troca" && n.estado === "aberta")) return fail(c, 409, "Aceite ou recuse todas as sugestões antes de concluir");
  const obj = await c.env.MEDIA.get(t.v.arquivo);
  if (!obj) return fail(c, 404, "Arquivo do texto não encontrado");
  const bytes = aplicarTrocasDocx(new Uint8Array(await obj.arrayBuffer()), notas.filter((n) => n.estado === "aceita"));
  const numero = t.v.numero + 1;
  const chave = `submissoes/${t.s.id}/${numero}.docx`;
  const nome = t.v.nome.replace(/( - revisado)?(\.docx)?$/i, " - revisado.docx");
  await c.env.MEDIA.put(chave, bytes, { httpMetadata: { contentType: MIME_DOCX } });
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO submissoes_versoes (id, submissao_id, numero, arquivo, nome, bytes, html, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), t.s.id, numero, chave, nome, bytes.byteLength, docxParaHtml(bytes), now()),
    c.env.DB.prepare("UPDATE submissoes SET situacao = 'enviado', updated_at = ? WHERE id = ?").bind(now(), t.s.id),
  ]);
  for (const e of organizadoresDe(t.s.extra))
    await enviarEmail(c, e, `Nova versão: ${t.s.titulo}`, `${conta.nome || conta.email} concluiu a revisão e gerou a versão ${numero} de "${t.s.titulo}" (chamada "${t.s.chamada}").\n\nPara ler e avaliar: ${enderecoDoSite(c)}/conta/textos/${t.s.id}`);
  return c.json({ ok: true, versao: numero });
});

app.post("/conta/submissoes/:id/versoes", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id"));
  if (!t || t.papel !== "autor" || !t.v) return fail(c, 404, "Texto não encontrado");
  if (t.s.situacao !== "aprovado_modificacoes") return fail(c, 409, "Nova versão só quando os organizadores pedem modificações");
  const env = await lerEnvio(c);
  if (env instanceof Response) return env;
  if (env.word instanceof Response) return env.word;
  const { bytes, html, nome } = env.word!; // obrigatório aqui (lerEnvio sem "opcional")
  const numero = t.v.numero + 1;
  const chave = `submissoes/${t.s.id}/${numero}.docx`;
  await c.env.MEDIA.put(chave, bytes, { httpMetadata: { contentType: MIME_DOCX } });
  await c.env.DB.batch([
    c.env.DB.prepare("INSERT INTO submissoes_versoes (id, submissao_id, numero, arquivo, nome, bytes, html, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), t.s.id, numero, chave, nome, bytes.byteLength, html, now()),
    c.env.DB.prepare("UPDATE submissoes SET situacao = 'enviado', updated_at = ? WHERE id = ?").bind(now(), t.s.id),
  ]);
  for (const e of organizadoresDe(t.s.extra))
    await enviarEmail(c, e, `Nova versão: ${t.s.titulo}`, `${conta.nome || conta.email} enviou a versão ${numero} de "${t.s.titulo}" (chamada "${t.s.chamada}").\n\nPara ler e avaliar: ${enderecoDoSite(c)}/conta/textos/${t.s.id}`);
  return c.json({ ok: true, versao: numero });
});

// ---------- pagamento do autor aprovado (Mercado Pago, Checkout Pro) ----------
type Cobranca = { valor: number; inclusos: number; adicional: number };
const cobrancaDe = (extra: string): Cobranca | null => {
  try {
    return (JSON.parse(extra || "{}") as { cobranca?: Cobranca }).cobranca ?? null;
  } catch {
    return null;
  }
};
const reais = (centavos: number) => Math.round(centavos) / 100;
const fmtReais = (centavos: number) => reais(centavos).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const EnderecoInput = z.object({
  destinatario: z.string().trim().min(3, "Escreva o nome de quem recebe").max(120),
  cep: z.string().trim().regex(/^\d{5}-?\d{3}$/, "CEP inválido"),
  logradouro: z.string().trim().min(2, "Escreva a rua").max(200),
  numero: z.string().trim().min(1, "Escreva o número").max(20),
  complemento: z.string().trim().max(100).default(""),
  bairro: z.string().trim().min(2, "Escreva o bairro").max(100),
  cidade: z.string().trim().min(2, "Escreva a cidade").max(100),
  uf: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "UF com 2 letras"),
  telefone: z.string().trim().min(8, "Escreva um telefone").max(40),
});
const PedidoInput = z.object({ adicionais: z.number().int().min(0).max(200), endereco: EnderecoInput });

app.post("/conta/submissoes/:id/pedido", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id"));
  if (!t || t.papel !== "autor") return fail(c, 404, "Texto não encontrado");
  if (t.s.situacao !== "aprovado") return fail(c, 409, "O pagamento abre depois da aprovação");
  const cob = cobrancaDe(t.s.extra);
  if (!cob || cob.valor <= 0) return fail(c, 409, "A editora ainda não definiu o valor desta chamada");
  if (!c.env.MP_ACCESS_TOKEN) return fail(c, 409, "Pagamento ainda não configurado pela editora");
  const d = await body(c, PedidoInput);
  if (d instanceof Response) return d;
  const pedidos = c.env.DB.prepare("SELECT id, status FROM pedidos WHERE submissao_id = ?").bind(t.s.id);
  const existentes = (await pedidos.all<{ id: string; status: string }>()).results;
  if (existentes.some((p) => p.status === "pago")) return fail(c, 409, "Este texto já está pago");
  // Valor sempre calculado aqui, pela chamada (nunca vem do navegador).
  const valor = cob.valor + d.adicionais * cob.adicional;
  const id = existentes[0]?.id ?? crypto.randomUUID();
  const site = enderecoDoSite(c);
  const itens = [{ title: `Publicação: ${t.s.titulo} — ${t.s.chamada}`.slice(0, 250), quantity: 1, unit_price: reais(cob.valor) }];
  if (d.adicionais > 0) itens.push({ title: `Exemplares adicionais — ${t.s.chamada}`.slice(0, 250), quantity: d.adicionais, unit_price: reais(cob.adicional) });
  const pref = await criarPreferencia(c.env.MP_ACCESS_TOKEN, {
    itens,
    pedido: id,
    email: conta.email,
    volta: `${site}/conta/textos/${t.s.id}?pagamento=retorno`,
    aviso: `${site}/api/pagamentos/mercadopago`,
    publico: /^https:\/\//.test(site) && !/^https:\/\/(localhost|127\.0\.0\.1)/.test(site),
  });
  if (!pref) return fail(c, 502, "Não foi possível abrir o pagamento. Tente de novo em instantes.");
  await c.env.DB.prepare(
    "INSERT INTO pedidos (id, submissao_id, conta_id, valor, adicionais, endereco, mp_preferencia, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET valor = excluded.valor, adicionais = excluded.adicionais, endereco = excluded.endereco, mp_preferencia = excluded.mp_preferencia, updated_at = excluded.updated_at",
  )
    .bind(id, t.s.id, conta.id, valor, d.adicionais, JSON.stringify(d.endereco), pref.id, now(), now())
    .run();
  return c.json({ ok: true, link: pref.link });
});

/** Confirma no Mercado Pago e marca o pedido como pago (aprovado, mesmo pedido, mesmo valor, em reais). */
async function confirmarPagamento(c: Ctx, pagamentoId: string) {
  if (!c.env.MP_ACCESS_TOKEN) return null;
  const pg = await lerPagamento(c.env.MP_ACCESS_TOKEN, pagamentoId);
  if (!pg || pg.status !== "approved" || pg.currency_id !== "BRL") return null;
  const p = await c.env.DB.prepare("SELECT id, valor, status, submissao_id FROM pedidos WHERE id = ?").bind(pg.external_reference).first<{ id: string; valor: number; status: string; submissao_id: string }>();
  if (!p || Math.round(pg.transaction_amount * 100) !== p.valor) return null;
  if (p.status === "pago") return p;
  const r = await c.env.DB.prepare("UPDATE pedidos SET status = 'pago', mp_pagamento = ?, pago_at = ?, updated_at = ? WHERE id = ? AND status != 'pago'").bind(pg.id, now(), now(), p.id).run();
  if (r.meta.changes) {
    // Avisos: autor (recibo) e editora (endereço para enviar os exemplares).
    const info = await c.env.DB.prepare("SELECT s.titulo, k.email, k.nome, coalesce(i.title, '') AS chamada, pe.endereco, pe.adicionais FROM pedidos pe JOIN submissoes s ON s.id = pe.submissao_id JOIN contas k ON k.id = pe.conta_id LEFT JOIN items i ON i.id = s.item_id WHERE pe.id = ?")
      .bind(p.id)
      .first<{ titulo: string; email: string; nome: string; chamada: string; endereco: string; adicionais: number }>();
    if (info) {
      const e = JSON.parse(info.endereco) as z.infer<typeof EnderecoInput>;
      const end = `${e.destinatario}\n${e.logradouro}, ${e.numero}${e.complemento ? ` — ${e.complemento}` : ""}\n${e.bairro} — ${e.cidade}/${e.uf} — CEP ${e.cep}\nTelefone: ${e.telefone}`;
      await enviarEmail(c, info.email, "Pagamento confirmado", `Recebemos o pagamento de ${fmtReais(p.valor)} referente a "${info.titulo}" (chamada "${info.chamada}").\n\nOs exemplares serão enviados para:\n${end}\n\nObrigado!`);
      const editora = dadosSmtp(c.env, (await lerConfig(c.env.DB)).email).para;
      if (editora) await enviarEmail(c, editora, `Pagamento recebido: ${info.titulo}`, `${info.nome || info.email} pagou ${fmtReais(p.valor)} (chamada "${info.chamada}"; ${info.adicionais} exemplar(es) adicional(is)).\n\nEnviar para:\n${end}`);
    }
  }
  return { ...p, status: "pago" };
}

app.post("/pagamentos/mercadopago", async (c) => {
  const dataId = c.req.query("data.id") ?? "";
  const ok = !!c.env.MP_WEBHOOK_SECRET && (await avisoAssinado(c.env.MP_WEBHOOK_SECRET, c.req.header("x-signature") ?? "", c.req.header("x-request-id") ?? "", dataId));
  if (!ok) return fail(c, 401, "Assinatura inválida");
  const tipo = c.req.query("type") ?? c.req.query("topic") ?? "";
  // A confirmação de verdade é a consulta ao Mercado Pago (o aviso só diz "olhe o pagamento X").
  if (tipo === "payment") await confirmarPagamento(c, dataId);
  return c.json({ ok: true });
});

app.post("/conta/submissoes/:id/pedido/conferir", async (c) => {
  const conta = await contaAtual(c);
  if (!conta) return fail(c, 401, "Entre na sua conta");
  const t = await textoDaConta(c.env.DB, conta, c.req.param("id"));
  if (!t || t.papel !== "autor") return fail(c, 404, "Texto não encontrado");
  const d = await body(c, z.object({ pagamento: z.string().min(1).max(100) }));
  if (d instanceof Response) return d;
  const p = await confirmarPagamento(c, d.pagamento);
  return c.json({ status: p && p.submissao_id === t.s.id ? "pago" : "pendente" });
});

// ---------- assistente de instalação (só enquanto o site não tem administrador) ----------
app.get("/instalar", async (c) => {
  if (!(await instalacaoPendente(c.env))) return c.json({ pendente: false });
  const { results } = await c.env.DB.prepare("SELECT id, nome, descricao, dados FROM temas WHERE origem = 'pronto' ORDER BY nome").all<{ id: string; nome: string; descricao: string; dados: string }>();
  const temas = results.map((t) => ({ id: t.id, nome: t.nome, descricao: t.descricao, cores: (JSON.parse(t.dados) as { cores: unknown }).cores }));
  return c.json({ pendente: true, temCodigo: !!c.env.CODIGO_INSTALACAO, temas });
});
app.post("/instalar", async (c) => {
  if (!(await instalacaoPendente(c.env))) return fail(c, 404, "Este site já foi instalado");
  if (await limited(c, "instalar", 5, 15 * 60_000)) return fail(c, 429, "Muitas tentativas. Espere 15 minutos e tente de novo.");
  const data = await body(c, InstalarInput);
  if (data instanceof Response) return data;
  const r = await instalar(c.env, data);
  if ("ok" in r) return c.json({ ok: true }, 201);
  if (r.erro === "ja-instalado") return fail(c, 404, "Este site já foi instalado");
  if (r.erro === "sem-codigo") return fail(c, 409, "Este site ainda não tem código de instalação: rode o instalador de novo");
  if (r.erro === "codigo") return fail(c, 403, "Código de instalação incorreto");
  return fail(c, 400, "Escolha um dos visuais prontos");
});

// ---------- login do painel ----------
app.post("/auth/login", async (c) => {
  const data = await body(c, LoginInput);
  if (data instanceof Response) return data;
  if (await limited(c, "login", 5, 15 * 60_000))
    return fail(c, 429, "Muitas tentativas. Espere 15 minutos e tente de novo.");
  if (await emailTravado(c, "login-email", data.email)) return fail(c, 429, "Muitas tentativas para este e-mail. Espere uma hora e tente de novo.");
  const usuario = await entrar(c.env.DB, c.env, data.email, data.password);
  if (!usuario) {
    await anotarErro(c, "login-email", data.email);
    return fail(c, 401, "E-mail ou senha incorretos");
  }
  await limparErros(c, "login-email", data.email);
  await c.env.DB.prepare("DELETE FROM hits WHERE kind = 'login' AND ip = ?").bind(ip(c)).run();
  await c.env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now()).run();
  const token = newToken();
  await c.env.DB.prepare("INSERT INTO sessions (token_hash, expires_at, user_id) VALUES (?, ?, ?)")
    .bind(await sha256(token), new Date(Date.now() + 14 * DAY).toISOString(), usuario.id)
    .run();
  setCookie(c, SESSION, token, { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: 14 * 86_400 });
  // Aparelho sem a marca: avisa o dono por e-mail (se foi outra pessoa, ele fica sabendo na hora) e marca este aparelho.
  if (!/^[A-Za-z0-9_-]{20,}$/.test(getCookie(c, APARELHO) ?? "")) {
    setCookie(c, APARELHO, newToken(), { path: "/", secure: true, httpOnly: true, sameSite: "Lax", maxAge: 400 * 86_400 });
    const cf = (c.req.raw as { cf?: { city?: string; country?: string } }).cf;
    const onde = [cf?.city, cf?.country].filter(Boolean).join(", ") || "local desconhecido";
    const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
    c.executionCtx.waitUntil(
      enviarEmail(c, usuario.email, "Entrada no painel por um aparelho novo", `Alguém entrou no painel do site com o seu e-mail em ${quando} (horário de Brasília), de ${onde}.\nNavegador: ${(c.req.header("user-agent") ?? "").slice(0, 160)}\n\nSe foi você, ignore. Se não foi, troque a senha e use "Sair de todos os aparelhos" no painel.`).catch(() => {}),
    );
  }
  return c.json({ ok: true });
});

const APARELHO = "__Host-wp_aparelho";

const hasSession = (c: Ctx) => sessaoValida(c.env.DB, getCookie(c, SESSION));
/** Quem entra no painel: o administrador do sistema (login do painel) ou um cadastrado com nível editor ou admin. */
async function papelNoPainel(c: Ctx): Promise<"admin" | "editor" | null> {
  if (await hasSession(c)) return "admin";
  const k = await contaAtual(c);
  return k && nivel(k.papel) >= nivel("editor") ? (k.papel as "admin" | "editor") : null;
}

app.get("/auth/me", async (c) => {
  const papel = await papelNoPainel(c);
  if (!papel) return c.json({ admin: false });
  const u = (await hasSession(c)) ? await usuarioDaSessao(c.env.DB, await sha256(getCookie(c, SESSION) ?? "")) : null;
  return c.json({ admin: true, papel, email: u?.email ?? (await contaAtual(c))?.email ?? c.env.ADMIN_EMAIL });
});

app.post("/auth/logout", async (c) => {
  const token = getCookie(c, SESSION);
  if (token) await c.env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256(token)).run();
  deleteCookie(c, SESSION, { path: "/", secure: true });
  // Editor ou admin cadastrado entra no painel pela conta do site: sair do painel encerra essa também.
  const conta = getCookie(c, COOKIE_CONTA);
  if (conta) await encerrarSessao(c.env.DB, conta);
  deleteCookie(c, COOKIE_CONTA, { path: "/", secure: true });
  return c.json({ ok: true });
});

// ---------- painel (tudo exige sessão) ----------
app.post("/auth/logout-all", async (c) => {
  if (!(await hasSession(c))) return fail(c, 401, "Entre no painel para continuar");
  await c.env.DB.prepare("DELETE FROM sessions").run();
  deleteCookie(c, SESSION, { path: "/", secure: true });
  return c.json({ ok: true });
});

// Editor cuida do conteúdo; níveis, atualizações, e-mail, IA, temas, fontes e configurações são só do admin.
// O editor cuida do conteúdo; sistema, cadastros e configurações (inclusive as gerais, em pages/site) são do administrador.
const SO_ADMIN = /^\/api\/admin\/(contas|atualizacoes|email-servidor|ai|demo|github|temas|fontes)(\/|$)/;
const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  const papel = await papelNoPainel(c);
  if (!papel) return fail(c, 401, "Entre no painel para continuar");
  if (papel === "editor" && (SO_ADMIN.test(c.req.path) || (/^\/api\/admin\/(config(\/|$)|pages\/site$)/.test(c.req.path) && c.req.method !== "GET"))) return fail(c, 403, "Só o administrador pode fazer isso");
  return next();
};
app.use("/admin/*", requireAdmin);

// Cadastrados do site (autores, organizadores, editores, admins): lista e nível.
app.get("/admin/contas", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT k.id, k.nome, k.email, k.papel, k.confirmado, k.telefone, k.instituicao, k.titulacao, k.orcid, k.lattes, k.google_sub IS NOT NULL AS google, k.created_at, (SELECT count(*) FROM submissoes s WHERE s.conta_id = k.id) AS textos FROM contas k ORDER BY k.created_at DESC",
  ).all();
  return c.json(results);
});
app.put("/admin/contas/:id", async (c) => {
  const d = await body(c, z.object({ papel: z.enum(PAPEIS) }));
  if (d instanceof Response) return d;
  const r = await c.env.DB.prepare("UPDATE contas SET papel = ?, updated_at = ? WHERE id = ?").bind(d.papel, now(), c.req.param("id")).run();
  return r.meta.changes ? c.json({ ok: true }) : fail(c, 404, "Cadastro não encontrado");
});

// Atualizações: versão instalada e, se houver, a nova (só com assinatura conferida). Node troca a versão no próprio
// servidor (env.ATUALIZAR); Cloudflare grava a versão na cópia do site no GitHub e a publicação automática publica.
type GitHubGuardado = { repo: string; sealed: string; last4: string };
const lerGitHub = async (db: D1Database) => {
  const r = await db.prepare("SELECT data FROM config WHERE key = 'github'").first<{ data: string }>();
  return r ? (JSON.parse(r.data) as GitHubGuardado) : null;
};
const gravarChave = (db: D1Database, key: string, data: unknown) =>
  db.prepare("INSERT INTO config (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
    .bind(key, JSON.stringify(data), now()).run();
async function apiDoGitHub(env: Env) {
  const g = await lerGitHub(env.DB);
  if (!g) return null;
  const chave = new TextDecoder().decode(await open(await importKek(env.KEK), g.sealed, "github"));
  return { repo: g.repo, gh: clienteGitHub(chave) };
}
const historico = async (db: D1Database) =>
  (await db.prepare("SELECT de, para, quando, resultado FROM atualizacoes ORDER BY id DESC LIMIT 10").all()).results;

app.get("/admin/atualizacoes", async (c) => {
  const g = await lerGitHub(c.env.DB);
  const extra = { modo: c.env.ATUALIZAR ? "node" : "github", github: g && { repo: g.repo, last4: g.last4 }, historico: await historico(c.env.DB) };
  if (!CHAVES_PUBLICAS.length) return c.json({ instalada: VERSAO_INSTALADA, nova: null, erro: "Este sistema ainda não tem a chave das versões.", ...extra });
  const r = await consultarAtualizacao(() => fetch(ENDERECO_VERSAO), CHAVES_PUBLICAS, VERSAO_INSTALADA);
  await gravarChave(c.env.DB, "versao_nova", { versao: r.nova?.versao ?? null, quando: now() });
  return c.json({ ...r, ...extra });
});

// Número no menu e aviso no Início: só o que a última consulta (painel ou a cada 12 h) guardou, sem sair do site.
app.get("/admin/atualizacoes/aviso", async (c) => {
  const r = await c.env.DB.prepare("SELECT data FROM config WHERE key = 'versao_nova'").first<{ data: string }>();
  const v = r ? (JSON.parse(r.data) as { versao: string | null }).versao : null;
  return c.json({ nova: v && compararVersoes(v, VERSAO_INSTALADA) > 0 ? v : null });
});

// Cópia do site no GitHub + chave que só enxerga essa cópia (guardada cifrada com a KEK, como as chaves de IA).
app.put("/admin/atualizacoes/github", async (c) => {
  const d = await body(c, z.object({ repo: z.string().regex(/^[\w.-]{1,100}\/[\w.-]{1,100}$/, "Escreva no formato dono/nome"), chave: z.string().trim().min(20).max(300) }));
  if (d instanceof Response) return d;
  try {
    const r = (await clienteGitHub(d.chave)("GET", `/repos/${d.repo}`)) as { permissions?: { push?: boolean } };
    if (!r.permissions?.push) return fail(c, 400, "Essa chave não pode gravar nessa cópia. Dê a ela a permissão Contents: Read and write.");
  } catch (e) {
    return fail(c, 400, `O GitHub não aceitou: ${(e as Error).message}`);
  }
  const sealed = await seal(await importKek(c.env.KEK), new TextEncoder().encode(d.chave), "github");
  await gravarChave(c.env.DB, "github", { repo: d.repo, sealed, last4: d.chave.slice(-4) });
  return c.json({ ok: true });
});
app.delete("/admin/atualizacoes/github", async (c) => {
  await c.env.DB.prepare("DELETE FROM config WHERE key = 'github'").run();
  return c.json({ ok: true });
});

app.post("/admin/atualizacoes/aplicar", async (c) => {
  if (!CHAVES_PUBLICAS.length) return fail(c, 409, "Este sistema ainda não tem a chave das versões.");
  const registrar = (para: string, resultado: string, volta: string | null = null) =>
    c.env.DB.prepare("INSERT INTO atualizacoes (de, para, quando, resultado, volta) VALUES (?, ?, ?, ?, ?)").bind(VERSAO_INSTALADA, para, now(), resultado, volta).run();
  if (!c.env.ATUALIZAR) {
    const api = await apiDoGitHub(c.env);
    if (!api) return fail(c, 409, "Ligue primeiro a cópia do site no GitHub.");
    try {
      const r = await atualizarPeloGitHub({ ...api, baixar: (u) => fetch(u), chaves: CHAVES_PUBLICAS, instalada: VERSAO_INSTALADA });
      await registrar(r.versao, "enviada ao GitHub", r.anterior);
      return c.json({ ok: true, versao: r.versao, mantidos: r.mantidos });
    } catch (e) {
      await registrar("?", `falhou: ${(e as Error).message}`.slice(0, 300));
      return fail(c, 502, `A atualização não foi feita: ${(e as Error).message}`);
    }
  }
  const r = await consultarAtualizacao(() => fetch(ENDERECO_VERSAO), CHAVES_PUBLICAS, VERSAO_INSTALADA);
  if (!r.nova) return fail(c, 409, r.erro ?? "Não há versão nova para instalar.");
  const pacote = r.nova.pacotes.node;
  if (!pacote) return fail(c, 409, "Esta versão não traz o pacote para esta hospedagem.");
  try {
    await c.env.ATUALIZAR(r.nova.versao, pacote);
  } catch (e) {
    await registrar(r.nova.versao, `falhou: ${(e as Error).message}`.slice(0, 300));
    return fail(c, 502, `A atualização não foi feita: ${(e as Error).message}`);
  }
  await registrar(r.nova.versao, "aplicada");
  return c.json({ ok: true, versao: r.nova.versao });
});

// Voltar (Cloudflare): commit novo na cópia com os arquivos de antes da última atualização; a Cloudflare publica.
app.post("/admin/atualizacoes/voltar", async (c) => {
  const ultima = await c.env.DB.prepare("SELECT id, de, volta FROM atualizacoes WHERE volta IS NOT NULL ORDER BY id DESC LIMIT 1").first<{ id: number; de: string; volta: string }>();
  const api = ultima && (await apiDoGitHub(c.env));
  if (!ultima || !api) return fail(c, 409, "Não há atualização pelo GitHub para desfazer.");
  try {
    await voltarNoGitHub(api.gh, api.repo, ultima.volta, `Voltar para a versão ${ultima.de}`);
  } catch (e) {
    return fail(c, 502, `Não foi possível voltar: ${(e as Error).message}`);
  }
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE atualizacoes SET volta = NULL WHERE id = ?").bind(ultima.id),
    c.env.DB.prepare("INSERT INTO atualizacoes (de, para, quando, resultado) VALUES (?, ?, ?, 'voltou')").bind(VERSAO_INSTALADA, ultima.de, now()),
  ]);
  return c.json({ ok: true, versao: ultima.de });
});

// Trocar a senha: confere a atual; a sessão de quem trocou continua e as outras saem.
app.put("/admin/senha", async (c) => {
  const data = await body(c, z.object({ atual: z.string().min(1).max(200), nova: z.string().min(12, "A senha nova precisa de 12 caracteres ou mais").max(200) }));
  if (data instanceof Response) return data;
  const tokenHash = await sha256(getCookie(c, SESSION) ?? "");
  const u = await usuarioDaSessao(c.env.DB, tokenHash);
  const linha = u && (await c.env.DB.prepare("SELECT password_hash FROM users WHERE id = ?").bind(u.id).first<{ password_hash: string }>());
  if (!u || !linha) return fail(c, 400, "Entre de novo no painel e tente outra vez");
  if (!(await verifyPassword(data.atual, linha.password_hash))) return fail(c, 400, "A senha atual não confere");
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?").bind(await hashPassword(data.nova), now(), u.id),
    c.env.DB.prepare("DELETE FROM sessions WHERE token_hash != ?").bind(tokenHash),
  ]);
  return c.json({ ok: true });
});

app.get("/admin/posts", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT posts.id, slug, title, excerpt, '' AS body, cover, published, published_at, updated_at, tema, subtema, resumo_ia, author_id, ${AUTOR_COLS} FROM posts ${AUTOR_JOIN} ORDER BY COALESCE(published_at, posts.created_at) DESC`,
  ).all<PostRow>();
  return c.json(results.map(post));
});
app.get("/admin/posts/:id", async (c) => {
  const r = await c.env.DB.prepare(`SELECT posts.*, ${AUTOR_COLS} FROM posts ${AUTOR_JOIN} WHERE posts.id = ?`).bind(c.req.param("id")).first<PostRow>();
  return r ? c.json(post(r)) : fail(c, 404, "Matéria não encontrada");
});

/** Guarda como o conteúdo estava antes de ser regravado (histórico de versões, até 30 por conteúdo). */
const MAX_REVISOES = 30;
async function guardarRevisao(db: D1Database, kind: TKind, ref: string) {
  const atual =
    kind === "page"
      ? await db.prepare("SELECT data FROM pages WHERE key = ?").bind(ref).first<{ data: string }>().then((r) => r?.data)
      : await db
          .prepare(`SELECT * FROM ${kind === "post" ? "posts" : kind === "pagina" ? "paginas" : "items"} WHERE id = ?`)
          .bind(ref)
          .first()
          .then((r) => (r ? JSON.stringify(r) : undefined));
  if (!atual) return;
  await db.batch([
    db.prepare("INSERT INTO revisions (id, kind, ref, data, created_at) VALUES (?, ?, ?, ?, ?)").bind(crypto.randomUUID(), kind, ref, atual, now()),
    db
      .prepare("DELETE FROM revisions WHERE kind = ?1 AND ref = ?2 AND id NOT IN (SELECT id FROM revisions WHERE kind = ?1 AND ref = ?2 ORDER BY created_at DESC LIMIT ?3)")
      .bind(kind, ref, MAX_REVISOES),
  ]);
}

/** Original mudou: apaga as traduções velhas agora e refaz as 3 em segundo plano. */
async function retraduzir(c: Ctx, kind: TKind, ref: string) {
  await invalidar(c.env.DB, kind, ref);
  c.executionCtx.waitUntil(traduzirTudo(c.env, kind, ref).catch((e) => console.error(e)));
}

async function savePost(c: Ctx, id: string | null) {
  const d = await body(c, PostInput);
  if (d instanceof Response) return d;
  const db = c.env.DB;
  const old = id ? await db.prepare("SELECT published_at, author_id FROM posts WHERE id = ?").bind(id).first<PostRow>() : null;
  if (id && !old) return fail(c, 404, "Matéria não encontrada");
  const cat = d.tema === null ? null : (await lerConfig(db)).categorias.lista.find((x) => x.chave === d.tema);
  if (d.tema === null ? d.subtema !== null : !cat || (d.subtema !== null && !cat.subtemas.some((s) => s.chave === d.subtema)))
    return fail(c, 400, "Confira os campos destacados", { subtema: "Tema ou subtema inválido" });
  let autor = d.authorId === undefined ? (old?.author_id ?? null) : d.authorId;
  if (autor && !(await db.prepare("SELECT 1 FROM authors WHERE id = ?").bind(autor).first())) {
    // O autor que a matéria já tinha foi excluído (ex.: ela estava na lixeira): volta ao padrão. Autor novo inexistente: erro.
    if (autor !== old?.author_id) return fail(c, 400, "Confira os campos destacados", { authorId: "Autor não encontrado" });
    autor = null;
  }
  const taken = await db.prepare("SELECT id FROM posts WHERE slug = ? AND id != ?").bind(d.slug, id ?? "").first();
  if (taken) return fail(c, 409, "Já existe uma matéria com esse endereço", { slug: "Endereço já usado" });
  const publishedAt = d.publishedAt ?? old?.published_at ?? (d.published ? now() : null);
  const newId = id ?? crypto.randomUUID();
  if (id) await guardarRevisao(db, "post", id);
  const args = [d.slug, d.title, d.excerpt, d.body, d.cover, d.published ? 1 : 0, publishedAt, now(), d.tema, d.subtema, JSON.stringify(d.seo), autor];
  if (id)
    await db
      .prepare(
        "UPDATE posts SET slug=?, title=?, excerpt=?, body=?, cover=?, published=?, published_at=?, updated_at=?, tema=?, subtema=?, seo=?, author_id=? WHERE id=?",
      )
      .bind(...args, id)
      .run();
  else
    await db
      .prepare(
        "INSERT INTO posts (slug, title, excerpt, body, cover, published, published_at, updated_at, tema, subtema, seo, author_id, id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      )
      .bind(...args, newId, now())
      .run();
  await c.env.DB.prepare("UPDATE posts SET resumo_ia = NULL, resumo_tentativas = 0 WHERE id = ?").bind(newId).run();
  await invalidar(c.env.DB, "post", newId);
  c.executionCtx.waitUntil(resumirETraduzir(c.env, newId).catch((e) => console.error(e)));
  if (d.published) c.executionCtx.waitUntil(avisarIndexNow(c.env, enderecoDoSite(c), [`${enderecoDoSite(c)}/materias/${d.slug}`]));
  return c.json({ id: newId }, id ? 200 : 201);
}
app.post("/admin/posts", (c) => savePost(c, null));
app.put("/admin/posts/:id", (c) => savePost(c, c.req.param("id")));
app.delete("/admin/posts/:id", async (c) => {
  await paraLixeira(c.env.DB, "post", c.req.param("id"));
  return c.json({ ok: true });
});

// ---------- autores ----------
type AutorRow = { id: string; name: string; photo: string | null; bio: string; links: string; is_default: number; posts: number };
app.get("/admin/authors", async (c) => {
  const { results } = await c.env.DB.prepare(
    `SELECT a.*, (SELECT count(*) FROM posts p WHERE p.author_id = a.id OR (a.is_default = 1 AND (p.author_id IS NULL OR p.author_id NOT IN (SELECT id FROM authors)))) AS posts
     FROM authors a ORDER BY a.is_default DESC, a.name COLLATE NOCASE`,
  ).all<AutorRow>();
  return c.json(results.map((a) => ({ id: a.id, name: a.name, photo: a.photo, bio: a.bio, links: JSON.parse(a.links) as unknown, padrao: a.is_default === 1, posts: a.posts })));
});
async function salvarAutor(c: Ctx, id: string | null) {
  const d = await body(c, AuthorInput);
  if (d instanceof Response) return d;
  const db = c.env.DB;
  if (id) {
    const r = await db.prepare("UPDATE authors SET name = ?, photo = ?, bio = ?, links = ? WHERE id = ?").bind(d.name, d.photo, d.bio, JSON.stringify(d.links), id).run();
    if (!r.meta.changes) return fail(c, 404, "Autor não encontrado");
    return c.json({ id });
  }
  const novo = crypto.randomUUID();
  await db
    .prepare("INSERT INTO authors (id, name, photo, bio, links, is_default, created_at) VALUES (?, ?, ?, ?, ?, NOT EXISTS (SELECT 1 FROM authors), ?)")
    .bind(novo, d.name, d.photo, d.bio, JSON.stringify(d.links), now())
    .run();
  return c.json({ id: novo }, 201);
}
app.post("/admin/authors", (c) => salvarAutor(c, null));
app.put("/admin/authors/:id", (c) => salvarAutor(c, c.req.param("id")));
app.post("/admin/authors/:id/padrao", async (c) => {
  const db = c.env.DB;
  if (!(await db.prepare("SELECT 1 FROM authors WHERE id = ?").bind(c.req.param("id")).first())) return fail(c, 404, "Autor não encontrado");
  await db.prepare("UPDATE authors SET is_default = (id = ?)").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});
app.delete("/admin/authors/:id", async (c) => {
  const db = c.env.DB;
  const a = await db.prepare("SELECT is_default FROM authors WHERE id = ?").bind(c.req.param("id")).first<{ is_default: number }>();
  if (!a) return fail(c, 404, "Autor não encontrado");
  if (a.is_default) return fail(c, 409, "O autor padrão não pode ser excluído. Escolha outro como padrão antes.");
  // As matérias dele passam a mostrar o autor padrão.
  await db.batch([
    db.prepare("UPDATE posts SET author_id = NULL WHERE author_id = ?").bind(c.req.param("id")),
    db.prepare("DELETE FROM authors WHERE id = ?").bind(c.req.param("id")),
  ]);
  return c.json({ ok: true });
});

/** Ações em várias matérias de uma vez. */
const Lote = z.object({ ids: z.array(z.uuid()).min(1).max(200), acao: z.enum(["publicar", "rascunho", "lixeira"]) });
app.post("/admin/posts/lote", async (c) => {
  const d = await body(c, Lote);
  if (d instanceof Response) return d;
  const db = c.env.DB;
  for (const id of d.ids) {
    if (d.acao === "lixeira") await paraLixeira(db, "post", id);
    else {
      await guardarRevisao(db, "post", id);
      if (d.acao === "publicar")
        await db.prepare("UPDATE posts SET published = 1, published_at = COALESCE(published_at, ?1), updated_at = ?1 WHERE id = ?2").bind(now(), id).run();
      else await db.prepare("UPDATE posts SET published = 0, updated_at = ? WHERE id = ?").bind(now(), id).run();
      if (d.acao === "publicar") {
        await invalidar(db, "post", id);
        c.executionCtx.waitUntil(resumirETraduzir(c.env, id).catch((e) => console.error(e)));
      }
    }
  }
  return c.json({ ok: true, feitas: d.ids.length });
});

// ---------- lixeira ----------
const TABELA = { post: "posts", item: "items", pagina: "paginas" } as const;
/** Move a linha inteira para a lixeira (30 dias) e tira do site. Página leva junto os itens dela (em _itens). */
async function paraLixeira(db: D1Database, kind: "post" | "item" | "pagina", id: string) {
  const row = await db.prepare(`SELECT * FROM ${TABELA[kind]} WHERE id = ?`).bind(id).first();
  if (!row) return false;
  const itens = kind === "pagina" ? (await db.prepare("SELECT * FROM items WHERE pagina_id = ?").bind(id).all()).results : [];
  await db.batch([
    db.prepare("INSERT OR REPLACE INTO trash (id, kind, data, deleted_at) VALUES (?, ?, ?, ?)").bind(id, kind, JSON.stringify(kind === "pagina" ? { ...row, _itens: itens } : row), now()),
    ...(kind === "pagina" ? [db.prepare("DELETE FROM items WHERE pagina_id = ?").bind(id)] : []),
    db.prepare(`DELETE FROM ${TABELA[kind]} WHERE id = ?`).bind(id),
    db.prepare("DELETE FROM translations WHERE kind = ? AND ref = ?").bind(kind, id),
  ]);
  return true;
}
app.get("/admin/trash", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, kind, json_extract(data, '$.title') AS title, json_extract(data, '$.kind') AS secao, deleted_at FROM trash ORDER BY deleted_at DESC",
  ).all();
  return c.json(results);
});
/** INSERTs dos itens de uma página que volta da lixeira (só colunas que existem hoje). */
async function linhasDeItens(db: D1Database, itens: Record<string, unknown>[]) {
  if (!itens.length) return [];
  const { results: cols } = await db.prepare("PRAGMA table_info(items)").all<{ name: string }>();
  return itens.map((r) => {
    const nomes = cols.map((x) => x.name).filter((n) => n in r);
    return db.prepare(`INSERT OR REPLACE INTO items (${nomes.join(",")}) VALUES (${nomes.map(() => "?").join(",")})`).bind(...nomes.map((n) => r[n] as string | number | null));
  });
}
app.post("/admin/trash/:id/restaurar", async (c) => {
  const db = c.env.DB;
  const t = await db.prepare("SELECT kind, data FROM trash WHERE id = ?").bind(c.req.param("id")).first<{ kind: "post" | "item" | "pagina"; data: string }>();
  if (!t) return fail(c, 404, "Não está na lixeira");
  const { _itens, ...row } = JSON.parse(t.data) as Record<string, unknown> & { _itens?: Record<string, unknown>[] };
  // Só colunas que existem hoje na tabela (o JSON veio do próprio banco, mas a tabela pode ter mudado).
  const { results: cols } = await db.prepare(`PRAGMA table_info(${TABELA[t.kind]})`).all<{ name: string }>();
  const nomes = cols.map((x) => x.name).filter((n) => n in row);
  if (t.kind === "post") {
    const taken = await db.prepare("SELECT 1 FROM posts WHERE slug = ?").bind(row.slug as string).first();
    if (taken) return fail(c, 409, "Já existe outra matéria com esse endereço. Mude o endereço dela antes de restaurar.");
  } else if (t.kind === "pagina") {
    const taken = await db.prepare("SELECT 1 FROM paginas WHERE slug = ?").bind(row.slug as string).first();
    if (taken) return fail(c, 409, "Já existe outra página com esse endereço. Mude o endereço dela antes de restaurar.");
  } else if (row.slug) {
    // Endereço de item é único dentro da página dona (itens antigos sem página: pelo kind).
    const taken = row.pagina_id
      ? await db.prepare("SELECT 1 FROM items WHERE pagina_id = ? AND slug = ?").bind(row.pagina_id as string, row.slug as string).first()
      : await db.prepare("SELECT 1 FROM items WHERE kind = ? AND slug = ?").bind(row.kind as string, row.slug as string).first();
    if (taken) return fail(c, 409, "Já existe outro item com esse endereço. Mude o endereço dele antes de restaurar.");
  }
  await db.batch([
    db.prepare(`INSERT INTO ${TABELA[t.kind]} (${nomes.join(",")}) VALUES (${nomes.map(() => "?").join(",")})`).bind(...nomes.map((n) => row[n] as string | number | null)),
    ...(await linhasDeItens(db, _itens ?? [])),
    // Página que volta ocupa o endereço dela: um redirecionamento antigo ali a esconderia.
    ...(t.kind === "pagina" ? [db.prepare("DELETE FROM redirecionamentos WHERE de = ?").bind(`/${row.slug as string}`)] : []),
    db.prepare("DELETE FROM trash WHERE id = ?").bind(c.req.param("id")),
  ]);
  c.executionCtx.waitUntil(traduzirTudo(c.env, t.kind, c.req.param("id")).catch((e) => console.error(e)));
  return c.json({ ok: true, kind: t.kind, secao: row.kind ?? null });
});
app.delete("/admin/trash/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM trash WHERE id = ?").bind(c.req.param("id")).run();
  await c.env.DB.prepare("DELETE FROM revisions WHERE ref = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

app.get("/admin/items/:kind", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT * FROM items WHERE kind = ? ORDER BY sort DESC, date DESC, created_at DESC",
  )
    .bind(c.req.param("kind"))
    .all<ItemRow>();
  return c.json(results.map(item));
});
async function saveItem(c: Ctx, kind: string, id: string | null) {
  if (!KINDS.includes(kind as Kind)) return fail(c, 404, "Seção não encontrada");
  const d = await body(c, ItemInput);
  if (d instanceof Response) return d;
  if (d.slug) {
    const taken = await c.env.DB.prepare("SELECT id FROM items WHERE kind = ? AND slug = ? AND id != ?").bind(kind, d.slug, id ?? "").first();
    if (taken) return fail(c, 409, "Já existe um item com esse endereço", { slug: "Endereço já usado" });
  }
  const args = [d.title, d.subtitle, d.place, d.date, d.url, d.image, d.body, d.sort, d.published ? 1 : 0, now(), d.slug, JSON.stringify(d.seo), d.tipo];
  if (id) {
    await guardarRevisao(c.env.DB, "item", id);
    const r = await c.env.DB.prepare(
      "UPDATE items SET title=?, subtitle=?, place=?, date=?, url=?, image=?, body=?, sort=?, published=?, updated_at=?, slug=?, seo=?, tipo=? WHERE id=? AND kind=?",
    )
      .bind(...args, id, kind)
      .run();
    if (!r.meta.changes) return fail(c, 404, "Item não encontrado");
    await retraduzir(c, "item", id);
    return c.json({ id });
  }
  const newId = crypto.randomUUID();
  await c.env.DB.prepare(
    "INSERT INTO items (title, subtitle, place, date, url, image, body, sort, published, updated_at, slug, seo, tipo, id, kind, created_at, pagina_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
  )
    .bind(...args, newId, kind, now(), PAGINA_DO_KIND[kind as Kind])
    .run();
  await retraduzir(c, "item", newId);
  return c.json({ id: newId }, 201);
}
app.post("/admin/items/:kind", (c) => saveItem(c, c.req.param("kind"), null));
app.put("/admin/items/:kind/:id", (c) => saveItem(c, c.req.param("kind"), c.req.param("id")));
app.delete("/admin/items/:kind/:id", async (c) => {
  await paraLixeira(c.env.DB, "item", c.req.param("id"));
  return c.json({ ok: true });
});

// ---------- Páginas (B4): só a inicial é fixa; as outras têm tipo (app/tipos.ts) e, conforme o tipo, itens ----------
type PaginaRow = { id: string; slug: string; tipo: string; modelo: string; title: string; lead: string; body: string; foto: string | null; opcoes: string; seo: string; published: number; created_at: string; updated_at: string };
const pagina = (r: PaginaRow) => ({ ...r, published: r.published === 1, opcoes: JSON.parse(r.opcoes || "{}") as Record<string, unknown>, seo: lerSeo(r.seo) });
const ORDEM_ITENS = "ORDER BY sort DESC, date DESC, created_at DESC";

/** Página traduzida (o "fim" traduzido volta para opcoes.fim). */
async function paginaTraduzida(db: D1Database, lang: string | undefined, r: PaginaRow) {
  const p = pagina(r);
  const [t] = await aplicar(db, "pagina", lang, [{ ...p, fim: (p.opcoes.fim as string) ?? "" }], (x) => x.id);
  const { fim, ...resto } = t!;
  return { ...resto, opcoes: { ...p.opcoes, ...(fim ? { fim } : {}) } };
}

app.get("/paginas/:slug", async (c) => {
  const db = c.env.DB;
  const r = await db.prepare("SELECT * FROM paginas WHERE slug = ? AND published = 1").bind(c.req.param("slug")).first<PaginaRow>();
  if (!r) return fail(c, 404, "Página não encontrada");
  const { results } = await db.prepare(`SELECT * FROM items WHERE pagina_id = ? AND published = 1 ${ORDEM_ITENS}`).bind(r.id).all<ItemRow>();
  const lang = c.req.query("lang");
  // Arquivos para baixar dos itens (repositório): nome, tipo e tamanho, para a lista mostrar sem abrir cada um.
  const ids = results.map((i) => (JSON.parse(i.extra || "{}") as { arquivo?: string }).arquivo).filter((x): x is string => !!x);
  const arquivos = ids.length
    ? Object.fromEntries(
        (await db.prepare(`SELECT id, name, mime, bytes FROM media WHERE id IN (SELECT value FROM json_each(?))`).bind(JSON.stringify(ids)).all<{ id: string; name: string; mime: string; bytes: number }>()).results.map(
          ({ id, ...m }) => [id, m],
        ),
      )
    : {};
  return c.json({ pagina: await paginaTraduzida(db, lang, r), itens: (await aplicar(db, "item", lang, results, (x) => x.id)).map(itemPublico), arquivos });
});
// Busca do site nas páginas e nos itens publicados (as matérias continuam em /posts?q=).
// Limite conhecido: procura só no texto original (português), não nas traduções; trocar se a busca em outros idiomas for pedida.
app.get("/busca", async (c) => {
  const q = (c.req.query("q") ?? "").trim().slice(0, 80);
  if (!q) return c.json({ paginas: [], itens: [] });
  const like = `%${q.replace(/[\\%_]/g, (m) => `\\${m}`)}%`;
  const db = c.env.DB;
  const { results: pags } = await db
    .prepare("SELECT slug, title, lead FROM paginas WHERE published = 1 AND (title LIKE ?1 ESCAPE '\\' OR lead LIKE ?1 ESCAPE '\\' OR body LIKE ?1 ESCAPE '\\') ORDER BY title LIMIT 20")
    .bind(like)
    .all<{ slug: string; title: string; lead: string }>();
  const { results: its } = await db
    .prepare(
      `SELECT i.id, i.slug, i.title, i.subtitle, i.image, p.slug AS pagina, p.tipo FROM items i JOIN paginas p ON p.id = i.pagina_id
       WHERE i.published = 1 AND p.published = 1 AND (i.title LIKE ?1 ESCAPE '\\' OR i.subtitle LIKE ?1 ESCAPE '\\' OR i.body LIKE ?1 ESCAPE '\\') ORDER BY i.title LIMIT 30`,
    )
    .bind(like)
    .all<{ id: string; slug: string; title: string; subtitle: string; image: string | null; pagina: string; tipo: string }>();
  return c.json({
    paginas: pags.map((p) => ({ title: p.title, resumo: p.lead, url: `/${p.slug}` })),
    // Item sem página própria (galeria, por exemplo) leva para a página onde ele aparece.
    itens: its.map((i) => ({ title: i.title, resumo: i.subtitle, image: i.image, url: (tipoDe(i.tipo)?.itens || null)?.paginaPropria ? `/${i.pagina}/${i.slug || i.id}` : `/${i.pagina}` })),
  });
});

app.get("/paginas/:slug/:item", async (c) => {
  const db = c.env.DB;
  const r = await db.prepare("SELECT * FROM paginas WHERE slug = ? AND published = 1").bind(c.req.param("slug")).first<PaginaRow>();
  const tipo = r && tipoDe(r.tipo);
  if (!r || !tipo || !tipo.itens || !tipo.itens.paginaPropria) return fail(c, 404, "Página não encontrada");
  const it = await db
    .prepare("SELECT * FROM items WHERE pagina_id = ?1 AND published = 1 AND (slug = ?2 OR id = ?2)")
    .bind(r.id, c.req.param("item"))
    .first<ItemRow>();
  if (!it) return fail(c, 404, "Item não encontrado");
  const lang = c.req.query("lang");
  const [t] = await aplicar(db, "item", lang, [it], (x) => x.id);
  return c.json({ pagina: await paginaTraduzida(db, lang, r), item: itemPublico(t!) });
});

/** Destino de um endereço antigo: exato ou pelo primeiro trecho (/antigo/item → /novo/item). */
export async function destinoRedirecionamento(db: D1Database, caminho: string): Promise<string | null> {
  const exato = await db.prepare("SELECT para FROM redirecionamentos WHERE de = ?").bind(caminho).first<{ para: string }>();
  if (exato) return exato.para;
  const m = caminho.match(/^(\/[^/]+)(\/.+)$/);
  if (!m) return null;
  const pai = await db.prepare("SELECT para FROM redirecionamentos WHERE de = ?").bind(m[1]).first<{ para: string }>();
  return pai ? pai.para + m[2] : null;
}
app.get("/redirecionamento", async (c) => c.json({ para: await destinoRedirecionamento(c.env.DB, c.req.query("de") ?? "") }));

app.get("/admin/paginas", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT p.*, (SELECT count(*) FROM items i WHERE i.pagina_id = p.id) AS itens FROM paginas p ORDER BY p.title COLLATE NOCASE",
  ).all<PaginaRow & { itens: number }>();
  return c.json(results.map((r) => ({ ...pagina(r), itens: r.itens })));
});
app.get("/admin/paginas/:id", async (c) => {
  const r = await c.env.DB.prepare("SELECT * FROM paginas WHERE id = ?").bind(c.req.param("id")).first<PaginaRow>();
  return r ? c.json(pagina(r)) : fail(c, 404, "Página não encontrada");
});
async function salvarPagina(c: Ctx, id: string | null) {
  const d = await body(c, PaginaInput);
  if (d instanceof Response) return d;
  const db = c.env.DB;
  const tipo = tipoDe(d.tipo);
  if (!tipo) return fail(c, 400, "Confira os campos destacados", { tipo: "Tipo de página desconhecido" });
  if (!tipo.modelos.some((m) => m.id === d.modelo)) return fail(c, 400, "Confira os campos destacados", { modelo: "Modelo desconhecido para este tipo" });
  const old = id ? await db.prepare("SELECT slug, tipo FROM paginas WHERE id = ?").bind(id).first<{ slug: string; tipo: string }>() : null;
  if (id && !old) return fail(c, 404, "Página não encontrada");
  if (old && old.tipo !== d.tipo) return fail(c, 400, "Confira os campos destacados", { tipo: "O tipo de uma página não muda depois de criada" });
  if (await db.prepare("SELECT 1 FROM paginas WHERE slug = ? AND id != ?").bind(d.slug, id ?? "").first())
    return fail(c, 409, "Já existe uma página com esse endereço", { slug: "Endereço já usado" });
  const args = [d.slug, d.tipo, d.modelo, d.title, d.lead, d.body, d.foto, JSON.stringify(d.opcoes), JSON.stringify(d.seo), d.published ? 1 : 0, now()];
  const novo = `/${d.slug}`;
  // Endereço novo deixa de ser redirecionamento; endereço trocado vira um (e quem apontava para o antigo passa a apontar para o novo).
  const redir = [db.prepare("DELETE FROM redirecionamentos WHERE de = ?").bind(novo)];
  if (old && old.slug !== d.slug) {
    const antigo = `/${old.slug}`;
    redir.push(
      db.prepare("UPDATE redirecionamentos SET para = ? WHERE para = ?").bind(novo, antigo),
      db.prepare("INSERT OR REPLACE INTO redirecionamentos (de, para, created_at) VALUES (?, ?, ?)").bind(antigo, novo, now()),
    );
  }
  const newId = id ?? crypto.randomUUID();
  if (id) await guardarRevisao(db, "pagina", id);
  await db.batch([
    id
      ? db.prepare("UPDATE paginas SET slug=?, tipo=?, modelo=?, title=?, lead=?, body=?, foto=?, opcoes=?, seo=?, published=?, updated_at=? WHERE id=?").bind(...args, id)
      : db.prepare("INSERT INTO paginas (slug, tipo, modelo, title, lead, body, foto, opcoes, seo, published, updated_at, id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)").bind(...args, newId, now()),
    ...redir,
  ]);
  await retraduzir(c, "pagina", newId);
  return c.json({ id: newId }, id ? 200 : 201);
}
app.post("/admin/paginas", (c) => salvarPagina(c, null));
app.put("/admin/paginas/:id", (c) => salvarPagina(c, c.req.param("id")));
app.delete("/admin/paginas/:id", async (c) => {
  return (await paraLixeira(c.env.DB, "pagina", c.req.param("id"))) ? c.json({ ok: true }) : fail(c, 404, "Página não encontrada");
});

app.get("/admin/paginas/:id/itens", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT * FROM items WHERE pagina_id = ? ${ORDEM_ITENS}`).bind(c.req.param("id")).all<ItemRow>();
  return c.json(results.map(item));
});
async function salvarItemDaPagina(c: Ctx, paginaId: string, id: string | null) {
  const db = c.env.DB;
  const p = await db.prepare("SELECT tipo FROM paginas WHERE id = ?").bind(paginaId).first<{ tipo: string }>();
  if (!p || !tipoDe(p.tipo)?.itens) return fail(c, 404, "Página não encontrada");
  const d = await body(c, ItemInput);
  if (d instanceof Response) return d;
  if (d.slug && (await db.prepare("SELECT 1 FROM items WHERE pagina_id = ? AND slug = ? AND id != ?").bind(paginaId, d.slug, id ?? "").first()))
    return fail(c, 409, "Já existe um item com esse endereço", { slug: "Endereço já usado" });
  const args = [d.title, d.subtitle, d.place, d.date, d.url, d.image, d.body, d.sort, d.published ? 1 : 0, now(), d.slug, JSON.stringify(d.seo), d.tipo, JSON.stringify(d.extra)];
  if (id) {
    await guardarRevisao(db, "item", id);
    const r = await db
      .prepare("UPDATE items SET title=?, subtitle=?, place=?, date=?, url=?, image=?, body=?, sort=?, published=?, updated_at=?, slug=?, seo=?, tipo=?, extra=? WHERE id=? AND pagina_id=?")
      .bind(...args, id, paginaId)
      .run();
    if (!r.meta.changes) return fail(c, 404, "Item não encontrado");
    await retraduzir(c, "item", id);
    return c.json({ id });
  }
  const newId = crypto.randomUUID();
  // kind antigo nas páginas que vieram das seções, para as telas e a tradução de hoje continuarem iguais.
  const kind = (Object.entries(PAGINA_DO_KIND).find(([, v]) => v === paginaId)?.[0] as Kind | undefined) ?? "";
  await db
    .prepare("INSERT INTO items (title, subtitle, place, date, url, image, body, sort, published, updated_at, slug, seo, tipo, extra, id, kind, pagina_id, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)")
    .bind(...args, newId, kind, paginaId, now())
    .run();
  await retraduzir(c, "item", newId);
  return c.json({ id: newId }, 201);
}
app.post("/admin/paginas/:id/itens", (c) => salvarItemDaPagina(c, c.req.param("id"), null));
app.put("/admin/paginas/:id/itens/:item", (c) => salvarItemDaPagina(c, c.req.param("id"), c.req.param("item")));
app.delete("/admin/paginas/:id/itens/:item", async (c) => {
  const ok = await c.env.DB.prepare("SELECT 1 FROM items WHERE id = ? AND pagina_id = ?").bind(c.req.param("item"), c.req.param("id")).first();
  return ok && (await paraLixeira(c.env.DB, "item", c.req.param("item"))) ? c.json({ ok: true }) : fail(c, 404, "Item não encontrado");
});

app.get("/admin/config", async (c) => c.json(await lerConfig(c.env.DB)));

// ---------- fontes do Google (cópia no próprio site) ----------
app.get("/admin/fontes/catalogo", async (c) => {
  try {
    return c.json(await catalogo());
  } catch {
    return fail(c, 502, "O catálogo de fontes não respondeu. Tente de novo em alguns minutos.");
  }
});
app.get("/admin/fontes/previa/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[a-z0-9-]{1,80}$/.test(id)) return fail(c, 404, "Fonte não encontrada");
  try {
    const b = await amostraDaFonte(id);
    if (!b) return fail(c, 404, "Fonte não encontrada");
    return new Response(b, { headers: { "content-type": "font/woff2", "cache-control": "private, max-age=86400" } });
  } catch {
    return fail(c, 502, "O catálogo de fontes não respondeu");
  }
});
app.get("/admin/fontes", async (c) => c.json(await fontesInstaladas(c.env.DB)));
app.post("/admin/fontes", async (c) => {
  const d = await body(c, z.object({ id: z.string().regex(/^[a-z0-9-]{1,80}$/) }));
  if (d instanceof Response) return d;
  try {
    return c.json(await instalarFonte(c.env, d.id), 201);
  } catch (e) {
    if (e instanceof ErroFonte) return fail(c, e.status, e.message);
    throw e;
  }
});
app.delete("/admin/fontes/:id", async (c) => {
  const id = c.req.param("id");
  const { aparencia } = await lerConfig(c.env.DB);
  if (Object.values(aparencia.fontes).includes(`g:${id}`)) return fail(c, 409, "Esta fonte está em uso na aparência. Troque a fonte antes de excluir.");
  const r = await c.env.DB.prepare("SELECT arquivos FROM fontes WHERE id = ?").bind(id).first<{ arquivos: string }>();
  if (!r) return fail(c, 404, "Fonte não encontrada");
  await c.env.DB.prepare("DELETE FROM fontes WHERE id = ?").bind(id).run();
  await Promise.all((JSON.parse(r.arquivos) as { arquivo: string }[]).map((a) => c.env.MEDIA.delete(`fontes/${id}/${a.arquivo}`)));
  return c.json({ ok: true });
});
// Valores das variáveis do servidor, para o painel mostrar como exemplo (a senha nunca sai: só se existe).
app.get("/admin/email-servidor", (c) =>
  c.json({ smtpHost: c.env.SMTP_HOST ?? "", smtpUser: c.env.SMTP_USER ?? "", avisoPara: c.env.ADMIN_EMAIL, temSenha: !!c.env.SMTP_PASS }),
);
app.put("/admin/config/:chave", async (c) => {
  const chave = c.req.param("chave");
  if (!Object.hasOwn(ESQUEMAS, chave)) return fail(c, 404, "Configuração não encontrada");
  const d = await body(c, ESQUEMAS[chave as ChaveConfig]);
  if (d instanceof Response) return d;
  if (chave === "aparencia") {
    // Fonte do Google só vale depois de instalada (os arquivos precisam estar no site).
    const ids = Object.values((d as Config["aparencia"]).fontes).filter((v) => v.startsWith("g:")).map((v) => v.slice(2));
    const inst = new Set((await fontesInstaladas(c.env.DB)).map((f) => f.id));
    if (ids.some((x) => !inst.has(x))) return fail(c, 400, "Instale a fonte do Google antes de usar");
    // Só "Ativar" marca tema. Mexeu em cor, fonte ou fundo: o visual passa a ser "feito à mão", sem tema ativo.
    const ap = d as Config["aparencia"];
    const antes = (await lerConfig(c.env.DB)).aparencia;
    const visual = (x: Config["aparencia"]) => JSON.stringify([x.cores, x.fontes, x.fundo]);
    ap.tema = visual(ap) === visual(antes) ? antes.tema : null;
  }
  if (chave === "categorias") {
    // Não deixa sumir categoria ou subcategoria que alguma matéria (lixeira inclusive) ainda usa.
    const pares = (d as Config["categorias"]).lista.flatMap((x) => [[x.chave, ""], ...x.subtemas.map((s) => [x.chave, s.chave])]);
    const emUso = await c.env.DB.prepare(
      `SELECT count(*) AS n FROM (SELECT tema, subtema FROM posts UNION ALL SELECT data->>'tema', data->>'subtema' FROM trash WHERE kind = 'post') p
       WHERE p.tema IS NOT NULL AND NOT EXISTS (SELECT 1 FROM json_each(?) j WHERE j.value->>0 = p.tema AND j.value->>1 = coalesce(p.subtema, ''))`,
    )
      .bind(JSON.stringify(pares))
      .first<{ n: number }>();
    if (emUso?.n) return fail(c, 409, "Há matérias usando o que foi removido; troque a categoria delas antes", { emUso: emUso.n });
  }
  await c.env.DB.prepare("INSERT INTO config (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
    .bind(chave, JSON.stringify(d), now())
    .run();
  return c.json({ ok: true });
});

app.put("/admin/pages/:key", async (c) => {
  const key = c.req.param("key") as PageKey;
  if (!(key in PageInput)) return fail(c, 404, "Página não encontrada");
  const d = await body(c, PageInput[key]);
  if (d instanceof Response) return d;
  await guardarRevisao(c.env.DB, "page", key);
  await c.env.DB.prepare("UPDATE pages SET data = ?, updated_at = ? WHERE key = ?").bind(JSON.stringify(d), now(), key).run();
  await retraduzir(c, "page", key);
  return c.json({ ok: true });
});

// Histórico de versões: lista (sem o conteúdo) e uma versão inteira para restaurar no editor.
app.get("/admin/revisions/:kind/:ref", async (c) => {
  const { results } = await c.env.DB.prepare(
    "SELECT id, created_at, json_extract(data, '$.title') AS title, length(data) AS tamanho FROM revisions WHERE kind = ? AND ref = ? ORDER BY created_at DESC",
  )
    .bind(c.req.param("kind"), c.req.param("ref"))
    .all();
  return c.json(results);
});
app.get("/admin/revision/:id", async (c) => {
  const r = await c.env.DB.prepare("SELECT data FROM revisions WHERE id = ?").bind(c.req.param("id")).first<{ data: string }>();
  return r ? c.json(JSON.parse(r.data)) : fail(c, 404, "Versão não encontrada");
});

app.get("/admin/messages", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM messages ORDER BY created_at DESC LIMIT 200").all();
  return c.json(results);
});
app.patch("/admin/messages/:id", async (c) => {
  await c.env.DB.prepare("UPDATE messages SET read = 1 WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});
app.delete("/admin/messages/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM messages WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

app.post("/admin/media", async (c) => {
  if (Number(c.req.header("content-length") ?? 0) > MAX_ARQUIVO_BYTES) return fail(c, 413, "Arquivo acima de 25 MB");
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.byteLength > MAX_ARQUIVO_BYTES) return fail(c, 413, "Arquivo acima de 25 MB");
  // Nome do arquivo (para achar na biblioteca e para o download): vem codificado no cabeçalho, limpo e curto.
  let nome = "";
  try {
    nome = decodeURIComponent(c.req.header("x-nome") ?? "");
  } catch {}
  // Corta o nome sem perder a extensão (ela decide o tipo do arquivo).
  nome = nome.replace(/[^\p{L}\p{N} ._()º°ª-]/gu, "");
  const ext = nome.match(/\.[A-Za-z0-9]{2,5}$/)?.[0] ?? "";
  if (nome.length > 120) nome = nome.slice(0, 120 - ext.length) + ext;
  // Imagem pelos bytes (até 5 MB); senão, arquivo para baixar pela extensão, conferida pelos bytes.
  let mime: string | null = detectImage(bytes);
  if (mime && bytes.byteLength > MAX_IMAGE_BYTES) return fail(c, 413, "Imagem acima de 5 MB");
  if (!mime) {
    const a = tipoDoArquivo(nome, bytes);
    if (a === "desconhecido") return fail(c, 415, "Envie imagem (JPG, PNG, WebP, AVIF) ou arquivo PDF, Word, Excel, PowerPoint, LibreOffice, ZIP, MP3, TXT ou CSV");
    if (a === "nao-confere") return fail(c, 400, "O conteúdo do arquivo não corresponde à extensão");
    mime = a.mime;
  }
  const id = crypto.randomUUID();
  await c.env.MEDIA.put(id, bytes, { httpMetadata: { contentType: mime } });
  await c.env.DB.prepare("INSERT INTO media (id, mime, bytes, created_at, name) VALUES (?, ?, ?, ?, ?)")
    .bind(id, mime, bytes.byteLength, now(), nome)
    .run();
  return c.json({ id }, 201);
});

// ---------- temas de aparência ----------
type TemaDados = Pick<TemaJson, "cores" | "fontes" | "fundo">;
type TemaRow = { id: string; nome: string; autor: string; versao: string; descricao: string; dados: string; previa: string | null; fundo: string | null; origem: string; criado: string };

async function gravarConfig(db: D1Database, chave: string, dado: unknown) {
  await db
    .prepare("INSERT INTO config (key, data, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at")
    .bind(chave, JSON.stringify(dado), now())
    .run();
}

/** Imagem de tema vai para a Mídia (aparece na biblioteca e conta como em uso enquanto o tema existir). */
async function gravarImagem(env: Env, b: Uint8Array, nome: string) {
  const mime = detectImage(b)!;
  const id = crypto.randomUUID();
  await env.MEDIA.put(id, b, { httpMetadata: { contentType: mime } });
  await env.DB.prepare("INSERT INTO media (id, mime, bytes, created_at, name) VALUES (?, ?, ?, ?, ?)").bind(id, mime, b.byteLength, now(), nome.slice(0, 120)).run();
  return id;
}

const temaDaLinha = (r: TemaRow) => ({ ...r, dados: JSON.parse(r.dados) as TemaDados });
const nomeArquivo = (nome: string) => (nome.normalize("NFD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "tema") + ".zip";
const respostaZip = (b: Uint8Array, nome: string) =>
  new Response(b as Uint8Array<ArrayBuffer>, { headers: { "content-type": "application/zip", "content-disposition": `attachment; filename="${nomeArquivo(nome)}"`, "x-content-type-options": "nosniff" } });
const bytesDaMidia = async (env: Env, id: string | null) => (id ? new Uint8Array(await ((await env.MEDIA.get(id))?.arrayBuffer() ?? new ArrayBuffer(0))) : undefined);
const comDados = (t: TemaJson): TemaDados => ({ cores: t.cores, fontes: t.fontes, ...(t.fundo ? { fundo: t.fundo } : {}) });

app.get("/admin/temas", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM temas ORDER BY CASE origem WHEN 'anterior' THEN 1 ELSE 0 END, criado DESC, nome").all<TemaRow>();
  return c.json({ temas: results.map(temaDaLinha), ativo: (await lerConfig(c.env.DB)).aparencia.tema });
});

app.post("/admin/temas", async (c) => {
  if (Number(c.req.header("content-length") ?? 0) > MAX_ZIP) return fail(c, 413, "Tema acima de 5 MB");
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  if (bytes.byteLength > MAX_ZIP) return fail(c, 413, "Tema acima de 5 MB");
  // Wolf Press: zip com tema.json na raiz. WordPress: zip com theme.json (na raiz ou numa pasta) ou o theme.json sozinho.
  let tema: TemaJson, previaB: Uint8Array | undefined, fundoB: Uint8Array | undefined, relatorio: Relatorio | undefined;
  let origem: "wolf" | "wordpress" = "wolf";
  try {
    const ehZip = bytes[0] === 0x50 && bytes[1] === 0x4b;
    const nomes: string[] = [];
    if (ehZip) abrirZip(bytes, () => false, (n) => void nomes.push(n));
    if (ehZip && nomes.includes("tema.json")) {
      const r = lerZipTema(bytes);
      if ("erro" in r) return fail(c, 400, r.erro);
      ({ tema, previa: previaB, fundo: fundoB } = r);
    } else {
      origem = "wordpress";
      let cat: Awaited<ReturnType<typeof catalogo>> = [];
      try {
        cat = await catalogo();
      } catch {} // sem catálogo, as fontes caem na do sistema e vão para o relatório
      const quer = (n: string) => /^(?:[^/]+\/)?(theme\.json|style\.css|screenshot\.(png|jpe?g|webp))$/.test(n);
      const arquivos = ehZip ? abrirZip(bytes, quer) : { "theme.json": bytes };
      const w = temaDoWordPress(arquivos, nomes, cat);
      ({ tema, previa: previaB, relatorio } = w);
      if (w.fundoArquivo) {
        const f = abrirZip(bytes, (n) => n === w.fundoArquivo)[w.fundoArquivo];
        if (f && f.length <= MAX_IMAGE_BYTES && detectImage(f)) fundoB = f;
        else {
          relatorio.fora.push(w.fundoArquivo);
          delete tema.fundo;
        }
      }
    }
  } catch (e) {
    if (e instanceof ErroTema) return fail(c, 400, e.message);
    throw e;
  }
  const id = crypto.randomUUID();
  const previa = previaB ? await gravarImagem(c.env, previaB, `Prévia do tema ${tema.nome}`) : null;
  const fundo = fundoB ? await gravarImagem(c.env, fundoB, `Fundo do tema ${tema.nome}`) : null;
  await c.env.DB.prepare("INSERT INTO temas (id, nome, autor, versao, descricao, dados, previa, fundo, origem, criado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .bind(id, tema.nome, tema.autor, tema.versao, tema.descricao, JSON.stringify(comDados(tema)), previa, fundo, origem, now())
    .run();
  return c.json({ id, ...(relatorio ? { relatorio } : {}) }, 201);
});

app.post("/admin/temas/:id/ativar", async (c) => {
  const db = c.env.DB;
  const row = await db.prepare("SELECT * FROM temas WHERE id = ?").bind(c.req.param("id")).first<TemaRow>();
  if (!row) return fail(c, 404, "Tema não encontrado");
  const { dados } = temaDaLinha(row);
  let fontes: Config["aparencia"]["fontes"];
  try {
    fontes = await resolverFontes(c.env, dados.fontes);
  } catch (e) {
    if (e instanceof ErroTema) return fail(c, 400, e.message);
    if (e instanceof ErroFonte) return fail(c, e.status, e.message);
    throw e;
  }
  const atual = (await lerConfig(db)).aparencia;
  // O visual de agora vira um tema "Visual anterior" (ficam os 3 mais recentes), para poder voltar.
  const quando = new Date().toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const anterior: TemaDados = { cores: atual.cores, fontes: await fontesParaTema(db, atual.fontes), fundo: { modo: atual.fundo.modo } };
  await db.batch([
    db.prepare("INSERT INTO temas (id, nome, autor, versao, descricao, dados, previa, fundo, origem, criado) VALUES (?, ?, '', '', '', ?, NULL, ?, 'anterior', ?)")
      .bind(crypto.randomUUID(), `Visual anterior (${quando.replace(",", "")})`, JSON.stringify(anterior), atual.fundo.imagem, now()),
    db.prepare("DELETE FROM temas WHERE origem = 'anterior' AND id != ? AND id NOT IN (SELECT id FROM temas WHERE origem = 'anterior' ORDER BY criado DESC LIMIT 3)").bind(row.id),
  ]);
  const nova = Aparencia.parse({ ...atual, cores: dados.cores, fontes, fundo: { imagem: row.fundo, modo: dados.fundo?.modo ?? "cobrir" }, tema: row.id });
  await gravarConfig(db, "aparencia", nova);
  return c.json({ ok: true });
});

app.get("/admin/temas/atual/zip", async (c) => {
  const a = (await lerConfig(c.env.DB)).aparencia;
  const tema: TemaJson = { formato: 1, nome: "Meu visual", autor: "", versao: "", descricao: "", cores: a.cores, fontes: await fontesParaTema(c.env.DB, a.fontes), fundo: { modo: a.fundo.modo } };
  return respostaZip(zipDoTema(tema, undefined, await bytesDaMidia(c.env, a.fundo.imagem)), tema.nome);
});

app.get("/admin/temas/:id/zip", async (c) => {
  const row = await c.env.DB.prepare("SELECT * FROM temas WHERE id = ?").bind(c.req.param("id")).first<TemaRow>();
  if (!row) return fail(c, 404, "Tema não encontrado");
  const { dados } = temaDaLinha(row);
  const tema: TemaJson = { formato: 1, nome: row.nome, autor: row.autor, versao: row.versao, descricao: row.descricao, ...dados };
  return respostaZip(zipDoTema(tema, await bytesDaMidia(c.env, row.previa), await bytesDaMidia(c.env, row.fundo)), row.nome);
});

app.delete("/admin/temas/:id", async (c) => {
  const id = c.req.param("id");
  if ((await lerConfig(c.env.DB)).aparencia.tema === id) return fail(c, 409, "Este é o tema ativo. Ative outro antes de excluir.");
  const row = await c.env.DB.prepare("SELECT previa, fundo, origem FROM temas WHERE id = ?").bind(id).first<{ previa: string | null; fundo: string | null; origem: string }>();
  if (!row) return fail(c, 404, "Tema não encontrado");
  await c.env.DB.prepare("DELETE FROM temas WHERE id = ?").bind(id).run();
  // Imagens que vieram no zip saem junto, se mais nada usa ("Visual anterior" aponta para a Mídia da pessoa: fica).
  if (row.origem !== "anterior")
    for (const m of [row.previa, row.fundo].filter((x): x is string => !!x)) {
      const u = await c.env.DB.prepare(`SELECT ${USO} AS uso FROM media m WHERE m.id = ?`).bind(m).first<{ uso: number }>();
      if (u && u.uso === 0) {
        await c.env.DB.prepare("DELETE FROM media WHERE id = ?").bind(m).run();
        await c.env.MEDIA.delete(m);
      }
    }
  return c.json({ ok: true });
});

// ---------- biblioteca de imagens ----------
// Onde cada imagem é usada: capa, texto ou SEO de matérias e itens, páginas fixas e itens na lixeira.
const USO = `(SELECT count(*) FROM posts WHERE cover = m.id OR instr(body, m.id) OR instr(seo, m.id))
  + (SELECT count(*) FROM items WHERE image = m.id OR instr(body, m.id) OR instr(seo, m.id) OR instr(extra, m.id))
  + (SELECT count(*) FROM paginas WHERE foto = m.id OR instr(body, m.id) OR instr(seo, m.id) OR instr(opcoes, m.id))
  + (SELECT count(*) FROM pages WHERE instr(data, m.id))
  + (SELECT count(*) FROM trash WHERE instr(data, m.id))
  + (SELECT count(*) FROM config WHERE instr(data, m.id))
  + (SELECT count(*) FROM temas WHERE previa = m.id OR fundo = m.id)
  + (SELECT count(*) FROM authors WHERE photo = m.id)`;
app.get("/admin/media", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT m.id, m.mime, m.bytes, m.created_at, m.name, m.alt, m.legenda, m.descricao, ${USO} AS uso FROM media m ORDER BY m.created_at DESC`).all();
  return c.json(results);
});
app.patch("/admin/media/:id", async (c) => {
  const campos = z
    .object({
      name: z.string().trim().max(120),
      alt: z.string().trim().max(300),
      legenda: z.string().trim().max(500),
      descricao: z.string().trim().max(5000),
    })
    .partial()
    .refine((x) => Object.keys(x).length > 0, "Nada para salvar");
  const d = await body(c, campos);
  if (d instanceof Response) return d;
  // Só colunas da lista acima entram no SQL (as chaves vêm do esquema, nunca do pedido cru).
  const cols = Object.keys(d) as (keyof typeof d)[];
  await c.env.DB.prepare(`UPDATE media SET ${cols.map((k) => `${k} = ?`).join(", ")} WHERE id = ?`)
    .bind(...cols.map((k) => d[k]!), c.req.param("id"))
    .run();
  return c.json({ ok: true });
});
app.delete("/admin/media/:id", async (c) => {
  const id = c.req.param("id");
  const r = await c.env.DB.prepare(`SELECT ${USO} AS uso FROM media m WHERE m.id = ?`).bind(id).first<{ uso: number }>();
  if (!r) return fail(c, 404, "Imagem não encontrada");
  if (r.uso > 0) return fail(c, 409, "Esta imagem está em uso. Tire ela das páginas antes de excluir.");
  await c.env.DB.prepare("DELETE FROM media WHERE id = ?").bind(id).run();
  await c.env.MEDIA.delete(id);
  return c.json({ ok: true });
});

// ---------- painel inicial ----------
app.get("/admin/resumo", async (c) => {
  const db = c.env.DB;
  const agora = now();
  const [posts, visitas, maisLidas, agendadas, msgs, ultimas, itens, lixeira, imagens, recentes, rascunhos] = await db.batch([
    db.prepare(
      "SELECT sum(published = 1 AND published_at <= ?1) AS publicadas, sum(published = 1 AND published_at > ?1) AS agendadas, sum(published = 0) AS rascunhos FROM posts",
    ).bind(agora),
    db.prepare("SELECT coalesce(sum(views), 0) AS total FROM posts"),
    db.prepare("SELECT id, title, slug, views FROM posts WHERE published = 1 AND views > 0 ORDER BY views DESC LIMIT 5"),
    db.prepare("SELECT id, title, published_at FROM posts WHERE published = 1 AND published_at > ? ORDER BY published_at LIMIT 5").bind(agora),
    db.prepare("SELECT count(*) AS n FROM messages WHERE read = 0"),
    db.prepare("SELECT id, name, body, created_at, read FROM messages ORDER BY created_at DESC LIMIT 5"),
    db.prepare("SELECT p.id, p.title, p.tipo, count(i.id) AS n FROM paginas p LEFT JOIN items i ON i.pagina_id = p.id GROUP BY p.id ORDER BY p.title COLLATE NOCASE"),
    db.prepare("SELECT count(*) AS n FROM trash"),
    db.prepare("SELECT count(*) AS n, coalesce(sum(bytes), 0) AS bytes FROM media"),
    db.prepare("SELECT id, title, slug, published_at FROM posts WHERE published = 1 AND published_at <= ? ORDER BY published_at DESC LIMIT 5").bind(agora),
    db.prepare("SELECT id, title, updated_at FROM posts WHERE published = 0 ORDER BY updated_at DESC LIMIT 3"),
  ]);
  return c.json({
    posts: posts!.results[0],
    visitas: (visitas!.results[0] as { total: number }).total,
    maisLidas: maisLidas!.results,
    agendadas: agendadas!.results,
    naoLidas: (msgs!.results[0] as { n: number }).n,
    ultimas: ultimas!.results,
    itens: (itens!.results as { id: string; title: string; tipo: string; n: number }[]).filter((x) => tipoDe(x.tipo)?.itens),
    lixeira: (lixeira!.results[0] as { n: number }).n,
    imagens: imagens!.results[0],
    recentes: recentes!.results,
    rascunhos: rascunhos!.results,
    pendentes: (await pendentes(db, 1000)).length,
  });
});

// ---------- estatísticas (números reais) ----------
app.get("/admin/estatisticas", async (c) => {
  const dias = Math.min(Math.max(Number(c.req.query("dias")) || 30, 1), 400);
  const desde = diaBrasil(Date.now() - (dias - 1) * DAY);
  const db = c.env.DB;
  const soma = (col: string, where = "") =>
    db.prepare(`SELECT ${col} AS nome, sum(entradas) AS visitas, sum(paginas) AS paginas FROM visitas WHERE dia >= ?1 ${where} GROUP BY ${col} ORDER BY visitas DESC, paginas DESC LIMIT 15`).bind(desde);
  const [porDia, paginas, origens, paises, aparelhos, materias] = await db.batch([
    db.prepare("SELECT dia, sum(entradas) AS visitas, sum(paginas) AS paginas FROM visitas WHERE dia >= ? GROUP BY dia ORDER BY dia").bind(desde),
    db.prepare("SELECT caminho AS nome, sum(paginas) AS paginas FROM visitas WHERE dia >= ? GROUP BY caminho ORDER BY paginas DESC LIMIT 15").bind(desde),
    soma("origem", "AND entradas > 0"),
    soma("pais", "AND entradas > 0"),
    soma("aparelho", "AND entradas > 0"),
    db.prepare(
      "SELECT slug, title, views, curtidas, compartilhamentos FROM posts WHERE published = 1 ORDER BY curtidas DESC, compartilhamentos DESC, views DESC LIMIT 20",
    ),
  ]);
  return c.json({
    dias,
    desde,
    porDia: porDia!.results,
    paginas: paginas!.results,
    origens: origens!.results,
    paises: paises!.results,
    aparelhos: aparelhos!.results,
    materias: materias!.results,
  });
});

// ---------- chaves de IA (tradução automática) ----------
const ERRO_IA: Record<string, string> = {
  auth: "O provedor recusou a chave. Confira se copiou certo.",
  "rate-limited": "O provedor está limitando pedidos agora. Tente em alguns minutos.",
  "provider-error": "O provedor respondeu com erro. Tente de novo.",
  unreachable: "Não foi possível falar com o provedor.",
};
const ChaveIA = z.object({
  provider: z.enum(PROVIDERS),
  key: z.string().trim().min(8).max(500),
  model: z.string().trim().max(100).regex(/^[A-Za-z0-9._:/-]*$/).default(""),
});

app.get("/admin/ai", async (c) => {
  const { results } = await c.env.DB.prepare("SELECT id, provider, model, last4, created_at FROM ai_keys ORDER BY created_at").all();
  const falta = await pendentes(c.env.DB, 1000);
  return c.json({ keys: results, kek: !!c.env.KEK, pendentes: falta.length });
});

/** Testa a chave (lista os modelos dela). Não grava nada. */
app.post("/admin/ai/test", async (c) => {
  const d = await body(c, ChaveIA);
  if (d instanceof Response) return d;
  const r = await testConnection(fetch, d.provider, d.key, d.model || undefined);
  return r.ok ? c.json(r) : fail(c, 400, ERRO_IA[r.error] ?? "Falha ao testar a chave");
});

app.post("/admin/ai/keys", async (c) => {
  const d = await body(c, ChaveIA);
  if (d instanceof Response) return d;
  if (!c.env.KEK) return fail(c, 400, "Falta configurar o segredo KEK no servidor (ver README)");
  if (!d.model) return fail(c, 400, "Escolha o modelo", { model: "Escolha o modelo" });
  const r = await testConnection(fetch, d.provider as AiProvider, d.key, d.model);
  if (!r.ok) return fail(c, 400, ERRO_IA[r.error] ?? "Falha ao testar a chave");
  if (r.modelFound === false) return fail(c, 400, "Esse modelo não existe para essa chave", { model: "Modelo não encontrado" });
  const id = crypto.randomUUID();
  const sealed = await seal(await importKek(c.env.KEK), new TextEncoder().encode(d.key), `ai_key:${id}`);
  await c.env.DB.prepare("INSERT INTO ai_keys (id, provider, model, sealed, last4, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(id, d.provider, d.model, sealed, d.key.slice(-4), now())
    .run();
  // Com chave nova, tenta o que estava esperando.
  c.executionCtx.waitUntil(rodarPendentes(c.env, 6).catch((e) => console.error(e)));
  return c.json({ id }, 201);
});

app.delete("/admin/ai/keys/:id", async (c) => {
  await c.env.DB.prepare("DELETE FROM ai_keys WHERE id = ?").bind(c.req.param("id")).run();
  return c.json({ ok: true });
});

/** Traduz agora um lote do que falta (o resto continua sozinho a cada 10 minutos). */
app.post("/admin/ai/run", async (c) => {
  await resumosPendentes(c.env, 3);
  const feitas = await rodarPendentes(c.env, 4);
  return c.json({ feitas, pendentes: (await pendentes(c.env.DB, 1000)).length });
});

// ---------- conteúdo de demonstração (só num site novo e vazio) ----------
app.get("/admin/demo", async (c) => c.json({ vazio: await siteVazio(c.env.DB) }));
app.post("/admin/demo", async (c) => {
  if (!(await siteVazio(c.env.DB))) return fail(c, 409, "O site já tem conteúdo: a demonstração só entra num site novo e vazio");
  await carregarDemo(c.env);
  return c.json({ ok: true });
});

app.notFound((c) => fail(c, 404, "Endereço não encontrado"));
app.onError((err, c) => {
  console.error(err);
  return c.json({ erro: "Erro interno. Tente de novo." }, 500);
});

/** A cada 12 h guarda se há versão nova (para o aviso no Início e o número no menu). */
async function consultaPeriodica(env: Env) {
  if (!CHAVES_PUBLICAS.length) return;
  const r = await env.DB.prepare("SELECT updated_at FROM config WHERE key = 'versao_nova'").first<{ updated_at: string }>();
  if (r && r.updated_at > ago(12 * 60 * 60_000)) return;
  const c = await consultarAtualizacao(() => fetch(ENDERECO_VERSAO), CHAVES_PUBLICAS, VERSAO_INSTALADA);
  if (!c.erro) await gravarChave(env.DB, "versao_nova", { versao: c.nova?.versao ?? null, quando: now() });
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    // Servidor de teste no computador (LOCAL_DEV no .dev.vars): sem cadeado e sem HSTS.
    const local = env.LOCAL_DEV === "1" || url.hostname === "localhost" || url.hostname === "127.0.0.1";
    // Sempre com cadeado; e um endereço só para o Google: www → sem www.
    if ((url.protocol === "http:" && !local) || url.hostname.startsWith("www."))
      return Response.redirect(`https://${url.hostname.replace(/^www\./, "")}${url.pathname}${url.search}`, 301);
    // Depois de uma atualização pelo painel, a primeira visita aplica as mudanças de banco que faltam.
    try {
      await bancoEmDia(env.DB);
    } catch (e) {
      console.error(e);
      return comSeguranca(new Response("O site está terminando uma atualização. Tente de novo em instantes.", { status: 503, headers: { "retry-after": "30", "content-type": "text/plain; charset=utf-8" } }), url, local, !!env.ESCONDER_DOS_BUSCADORES);
    }
    return comSeguranca(await rotear(req, env, ctx, url), url, local, !!env.ESCONDER_DOS_BUSCADORES);
  },
  // A cada 10 minutos: traduz o que ficou pendente (chave nova, falha passageira, limite do provedor).
  async scheduled(_e: ScheduledController, env: Env, ctx: ExecutionContext) {
    await bancoEmDia(env.DB);
    ctx.waitUntil(consultaPeriodica(env));
    ctx.waitUntil(resumosPendentes(env, 5).then(() => fichasPendentes(env, 5)).then(() => rodarPendentes(env, 9)));
    // Lixeira guarda por 30 dias; tentativas de login/contato e sessões vencidas não precisam ficar.
    ctx.waitUntil(
      env.DB.batch([
        env.DB.prepare("DELETE FROM trash WHERE deleted_at < ?").bind(ago(30 * DAY)),
        env.DB.prepare("DELETE FROM hits WHERE at < ?").bind(ago(DAY)),
        // Estatísticas: guarda pouco mais de um ano.
        env.DB.prepare("DELETE FROM visitas WHERE dia < ?").bind(diaBrasil(Date.now() - 400 * DAY)),
        env.DB.prepare("DELETE FROM sessions WHERE expires_at < ?").bind(now()),
      ]),
    );
  },
} satisfies ExportedHandler<Env>;

// Depois de instalado, o site nunca volta a "pendente": evita uma consulta ao banco por página.
let instalado = false;

async function rotear(req: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
    if (url.pathname.startsWith("/api/")) return app.fetch(req, env, ctx);
    const base = env.SITE_URL || url.origin;
    if (url.pathname === "/sitemap.xml") return sitemap(env, base);
    if (url.pathname === "/robots.txt") return robots(base, !!env.ESCONDER_DOS_BUSCADORES);
    // Versões para as IAs (worker/llms.ts); somem junto com o site quando ele está escondido dos buscadores.
    if (url.pathname === "/llms.txt" && !env.ESCONDER_DOS_BUSCADORES) return llmsTxt(env, base);
    if (url.pathname === "/feed" || url.pathname === "/feed/") return Response.redirect(`${base}/feed.xml`, 301);
    if (url.pathname === "/feed.xml" && !env.ESCONDER_DOS_BUSCADORES) return feedXml(env, base);
    const chaveIn = url.pathname.match(/^\/([a-f0-9]{32})\.txt$/);
    if (chaveIn && chaveIn[1] === (await chaveIndexNow(env.DB, false))) return new Response(chaveIn[1], { headers: { "content-type": "text/plain; charset=utf-8" } });
    if (url.pathname === "/.well-known/security.txt") return (await securityTxt(env, base)) ?? new Response("Não encontrado.", { status: 404 });
    // Endereços de um WordPress que existia antes no domínio (?cat=25, ?p=1...): redireciona de vez, para os buscadores esquecerem as páginas velhas.
    const WP = ["p", "cat", "page_id", "tag", "paged", "attachment_id", "author", "m", "feed", "preview"];
    if (!url.pathname.startsWith("/api/") && WP.some((k) => url.searchParams.has(k))) {
      const limpo = new URL(url);
      for (const k of WP) limpo.searchParams.delete(k);
      return Response.redirect(limpo.toString(), 301);
    }
    const md = url.pathname.match(/^\/materias\/([a-z0-9-]+)\.md$/);
    if (md && !env.ESCONDER_DOS_BUSCADORES) return (await materiaMd(env, base, md[1]!)) ?? new Response("Não encontrada.", { status: 404 });
    // Endereço que mudou (página renomeada ou /artigos → /publicacoes): leva ao novo, no mesmo idioma.
    if (!url.pathname.startsWith("/assets/") && url.pathname !== "/") {
      const [, prefixo = "", resto] = url.pathname.replace(/\/+$/, "").match(/^(\/(?:en|it|es))?(\/.*)$/) ?? [];
      const para = resto ? await destinoRedirecionamento(env.DB, resto) : null;
      if (para) return Response.redirect(`${url.origin}${prefixo}${para}${url.search}`, 301);
    }
    if (url.pathname.startsWith("/assets/")) {
      // Arquivo que não existe (ex.: versão antiga, ou pedido durante a troca de versão) não pode virar a página
      // do site guardada por 1 ano no cache: responde 404 sem cache.
      const r = await env.ASSETS.fetch(req);
      if (r.status === 200 && !(r.headers.get("content-type") ?? "").includes("text/html")) return r;
      return new Response("Arquivo não encontrado", { status: 404, headers: { "cache-control": "no-store" } });
    }
    if (req.method === "GET" || req.method === "HEAD") {
      // Site sem dono: toda página leva ao assistente; depois de instalado, /instalar não existe mais.
      const pendente = !instalado && (await instalacaoPendente(env));
      if (!pendente) instalado = true;
      // Só páginas: arquivo com extensão (imagem do lobo, ícone) segue normalmente.
      const arquivo = /\.[a-z0-9]+$/i.test(url.pathname);
      if (pendente && !arquivo && url.pathname !== "/instalar") return Response.redirect(`${url.origin}/instalar`, 302);
      return paginaComSeo(req, env, base);
    }
    return env.ASSETS.fetch(req);
}

/**
 * Cabeçalhos de segurança em toda resposta: cadeado obrigatório (HSTS), sem abrir o site dentro de outro (clickjacking),
 * sem adivinhar tipo de arquivo, e painel/API fora dos buscadores. A página HTML já vem com a CSP (worker/seo.ts).
 */
function comSeguranca(res: Response, url: URL, local: boolean, escondido = false) {
  const r = new Response(res.body, res);
  const h = r.headers;
  if (!local) h.set("strict-transport-security", "max-age=31536000");
  h.set("x-content-type-options", "nosniff");
  h.set("x-frame-options", "DENY");
  h.set("referrer-policy", "strict-origin-when-cross-origin");
  h.set("permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  h.set("cross-origin-opener-policy", "same-origin");
  if (!h.has("content-security-policy")) h.set("content-security-policy", "default-src 'none'; frame-ancestors 'none'");
  // Site ainda em teste (ESCONDER_DOS_BUSCADORES): nada dele entra nos buscadores.
  if (escondido || url.pathname.startsWith("/api/") || url.pathname === "/admin" || url.pathname.startsWith("/admin/")) h.set("x-robots-tag", "noindex, nofollow");
  return r;
}
