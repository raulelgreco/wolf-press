/**
 * SEO no servidor: o site é montado no navegador, mas Google, WhatsApp, LinkedIn etc. leem o HTML que chega.
 * Para cada endereço, o Worker coloca no <head> título, descrição, link canônico, idiomas alternativos,
 * prévia de compartilhamento (Open Graph) e dados estruturados (JSON-LD). Também gera sitemap.xml e robots.txt.
 */
import { aplicar } from "./traducao";

const LANGS = ["pt", "en", "it", "es"] as const;
type Lang = (typeof LANGS)[number];
const LOCALE: Record<Lang, string> = { pt: "pt-BR", en: "en-US", it: "it-IT", es: "es-ES" };
const OG_LOCALE: Record<Lang, string> = { pt: "pt_BR", en: "en_US", it: "it_IT", es: "es_ES" };
import { estiloDaAparencia, lerConfig, type Config } from "./config";
import { fontesDe } from "./fontes";
import { sessaoValida, tokenDoPedido } from "./sessao";
import { resolverFontes, type TemaJson } from "./temas";
import { tipoDe } from "../app/tipos";
const comLang = (lang: Lang, path: string) => (lang === "pt" ? path : `/${lang}${path === "/" ? "" : path}`);

const BUSCA: Record<Lang, string> = { pt: "Busca", en: "Search", it: "Ricerca", es: "Búsqueda" };

type Seo = { title?: string; description?: string; image?: string | null; noindex?: boolean };
type SiteSeo = { image?: string | null; google?: string; bing?: string; secoes?: Record<string, string> };
type Site = { name: string; tagline: string; intro: string; links?: { url: string }[]; seo?: SiteSeo };
export type Meta = {
  status: number;
  title: string;
  description: string;
  image: string | null;
  noindex: boolean;
  type: "website" | "article" | "profile";
  jsonld: unknown[];
  publicado?: string | null;
  alterado?: string;
  autor?: string;
  /** Imagem que o navegador deve buscar primeiro (a capa do destaque da página inicial). */
  preload?: string | null;
  /** Versão em Markdown para as IAs (worker/llms.ts). */
  markdown?: string;
};

const json = (v: string | undefined) => {
  try {
    return v ? (JSON.parse(v) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};
/** Texto puro e curto para a descrição (tira Markdown e quebras). */
export const resumir = (s: string, max = 160) => {
  const t = s
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[#>*_`~|-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : t;
};
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Separa o idioma do caminho: /en/sobre → ["en", "/sobre"]. */
export function separar(pathname: string): [Lang, string] {
  const m = pathname.match(/^\/(en|it|es)(\/.*)?$/);
  const resto = (m ? (m[2] ?? "/") : pathname).replace(/\/+$/, "") || "/";
  return [(m?.[1] as Lang) ?? "pt", resto];
}

export async function site(db: D1Database, lang: Lang): Promise<Site> {
  const r = await db.prepare("SELECT data FROM pages WHERE key = 'site'").first<{ data: string }>();
  const s = { k: "site", ...(json(r?.data) as unknown as Site) };
  const [t] = await aplicar(db, "page", lang, [s], (x) => x.k);
  return t ?? s;
}

/** O que vai no <head> de cada endereço. */
export async function metaDaRota(db: D1Database, base: string, lang: Lang, resto: string, s: Site, cfg: Config): Promise<Meta> {
  const ss = s.seo ?? {};
  const padrao = ss.secoes?.inicio || s.intro || s.tagline;
  // O site é do autor padrão (Person nos dados estruturados).
  const padraoAutor = await db.prepare("SELECT id, name FROM authors WHERE is_default = 1").first<{ id: string; name: string }>();
  const pessoa = { "@type": "Person", name: padraoAutor?.name ?? s.name, url: base, sameAs: (s.links ?? []).map((l) => l.url) };
  const titulo = (t: string) => `${t} | ${s.name}`;
  const m = (x: Partial<Meta> & { title: string }): Meta => ({
    status: 200,
    description: padrao,
    image: ss.image ?? null,
    noindex: false,
    type: "website",
    jsonld: [],
    ...x,
  });
  const comSeo = (seo: Seo, x: Partial<Meta> & { title: string }) =>
    m({
      ...x,
      title: seo.title ? titulo(seo.title) : x.title,
      description: seo.description || x.description || padrao,
      image: seo.image || x.image || ss.image || null,
      noindex: !!seo.noindex,
    });

  if (resto === "/") {
    // A mesma matéria que a página inicial põe em destaque (a mais recente publicada).
    const destaque = await db
      .prepare("SELECT cover FROM posts WHERE published = 1 AND published_at <= ? ORDER BY published_at DESC LIMIT 1")
      .bind(new Date().toISOString())
      .first<{ cover: string | null }>();
    return m({
      preload: destaque?.cover ?? null,
      title: s.tagline ? `${s.name} — ${s.tagline}` : s.name,
      jsonld: [{ "@type": "WebSite", name: s.name, url: base, inLanguage: LOCALE[lang], author: pessoa }, pessoa],
    });
  }

  if (resto === "/busca") return m({ title: titulo(BUSCA[lang]), noindex: true });
  // Área do autor das chamadas (app/routes/conta.tsx): só em português.
  if (lang === "pt" && (resto === "/conta" || resto === "/conta/entrar" || /^\/conta\/textos\/[A-Za-z0-9-]{1,64}$/.test(resto)))
    return m({ title: titulo(resto === "/conta/entrar" ? "Entrar" : "Minha área"), noindex: true });

  const categoria = resto.match(/^\/categorias\/([a-z0-9-]+)$/);
  if (categoria) {
    const c = cfg.categorias.lista.find((x) => x.chave === categoria[1]);
    return c ? m({ title: titulo(c.nomes[lang] || c.nomes.pt) }) : m({ status: 404, title: titulo("404"), noindex: true });
  }

  const materia = resto.match(/^\/materias\/([a-z0-9-]+)$/);
  if (materia) {
    const r = await db
      .prepare(
        `SELECT posts.id, slug, title, excerpt, body, cover, published_at, updated_at, resumo_ia, seo, a.id AS autor_id, a.name AS autor_nome, a.links AS autor_links FROM posts
         LEFT JOIN authors a ON a.id = posts.author_id WHERE slug = ? AND published = 1 AND published_at <= ?`,
      )
      .bind(materia[1], new Date().toISOString())
      .first<Record<string, string>>();
    if (!r) return m({ status: 404, title: titulo("404"), noindex: true });
    const [p = r] = await aplicar(db, "post", lang, [r], (x) => x.id!);
    const seo = json(r.seo) as Seo;
    const desc = p.excerpt || p.resumo_ia || resumir(p.body ?? "");
    const img = seo.image || p.cover || ss.image || null;
    const autor =
      r.autor_id && r.autor_id !== padraoAutor?.id
        ? { "@type": "Person", name: r.autor_nome, sameAs: (JSON.parse(r.autor_links || "[]") as { url: string }[]).map((l) => l.url) }
        : pessoa;
    return comSeo(seo, {
      autor: autor.name ?? undefined,
      title: titulo(p.title!),
      description: resumir(desc),
      image: p.cover ?? null,
      type: "article",
      markdown: lang === "pt" ? `/materias/${r.slug}.md` : undefined,
      publicado: p.published_at,
      alterado: p.updated_at,
      jsonld: [
        {
          "@type": "BlogPosting",
          headline: seo.title || p.title,
          description: seo.description || resumir(desc, 300),
          ...(img ? { image: `${base}/api/media/${img}` } : {}),
          datePublished: p.published_at,
          dateModified: p.updated_at,
          inLanguage: LOCALE[lang],
          author: autor,
          publisher: pessoa,
          mainEntityOfPage: `${base}${comLang(lang, resto)}`,
        },
      ],
    });
  }

  // Páginas criadas no painel (/<página>) e itens com página própria (/<página>/<item>).
  const pg = resto.match(/^\/([a-z0-9-]+)(?:\/([A-Za-z0-9-]+))?$/);
  const row = pg && (await db.prepare("SELECT * FROM paginas WHERE slug = ? AND published = 1").bind(pg[1]).first<Record<string, string>>());
  if (row && !pg![2]) {
    const [t = row] = await aplicar(db, "pagina", lang, [row], (x) => x.id!);
    const sobre = row.modelo === "sobre";
    return comSeo(json(row.seo) as Seo, {
      title: titulo(t.title!),
      description: resumir(t.lead || t.body || "") || padrao,
      image: row.foto ?? null,
      type: sobre ? "profile" : "website",
      jsonld: sobre ? [{ "@type": "ProfilePage", mainEntity: { ...pessoa, description: resumir(t.lead || t.body || "", 300) } }] : [],
    });
  }
  const tipo = row && tipoDe(row.tipo!);
  if (row && tipo && tipo.itens && tipo.itens.paginaPropria) {
    const r = await db
      .prepare("SELECT * FROM items WHERE pagina_id = ?1 AND published = 1 AND (slug = ?2 OR id = ?2)")
      .bind(row.id, pg![2])
      .first<Record<string, string>>();
    if (!r) return m({ status: 404, title: titulo("404"), noindex: true });
    const [p = r] = await aplicar(db, "item", lang, [r], (x) => x.id!);
    return comSeo(json(r.seo) as Seo, {
      title: titulo(p.title!),
      description: resumir(p.body ?? ""),
      image: p.image ?? null,
      jsonld: [{ "@type": "CreativeWork", name: p.title, description: resumir(p.body ?? "", 300), creator: pessoa, ...(p.url ? { url: p.url } : {}) }],
    });
  }

  if (resto === "/admin") return m({ title: "Painel", noindex: true });
  return m({ status: 404, title: titulo("404"), noindex: true });
}

/** As tags do <head>. Cada uma leva data-seo para o navegador saber que vieram do servidor. */
export function tags(meta: Meta, base: string, lang: Lang, resto: string, site: { google?: string; bing?: string; name: string }, langs: readonly Lang[] = LANGS) {
  const url = `${base}${comLang(lang, resto)}`;
  const img = meta.image ? `${base}/api/media/${meta.image}` : null;
  const t: string[] = [
    `<title data-seo>${esc(meta.title)}</title>`,
    `<meta data-seo name="description" content="${esc(meta.description)}">`,
    `<meta data-seo name="robots" content="${meta.noindex ? "noindex, follow" : "index, follow, max-image-preview:large"}">`,
    `<meta data-seo property="og:site_name" content="${esc(site.name)}">`,
    `<meta data-seo property="og:type" content="${meta.type}">`,
    `<meta data-seo property="og:title" content="${esc(meta.title)}">`,
    `<meta data-seo property="og:description" content="${esc(meta.description)}">`,
    `<meta data-seo property="og:url" content="${esc(url)}">`,
    `<meta data-seo property="og:locale" content="${OG_LOCALE[lang]}">`,
    `<meta data-seo name="twitter:card" content="${img ? "summary_large_image" : "summary"}">`,
  ];
  if (img) t.push(`<meta data-seo property="og:image" content="${esc(img)}">`, `<meta data-seo name="twitter:image" content="${esc(img)}">`);
  if (meta.preload) t.push(`<link data-seo rel="preload" as="image" fetchpriority="high" href="/api/media/${esc(meta.preload)}">`);
  t.push(`<link data-seo rel="alternate" type="application/rss+xml" title="RSS" href="${esc(base)}/feed.xml">`);
  if (meta.markdown) t.push(`<link data-seo rel="alternate" type="text/markdown" href="${esc(base + meta.markdown)}">`);
  if (meta.publicado) t.push(`<meta data-seo property="article:published_time" content="${esc(meta.publicado)}">`);
  if (meta.alterado && meta.type === "article") t.push(`<meta data-seo property="article:modified_time" content="${esc(meta.alterado)}">`);
  if (meta.type === "article") t.push(`<meta data-seo property="article:author" content="${esc(meta.autor ?? "")}">`);
  if (!meta.noindex) {
    t.push(`<link data-seo rel="canonical" href="${esc(url)}">`);
    for (const l of langs) t.push(`<link data-seo rel="alternate" hreflang="${LOCALE[l]}" href="${esc(base + comLang(l, resto))}">`);
    t.push(`<link data-seo rel="alternate" hreflang="x-default" href="${esc(base + resto)}">`);
  }
  if (site.google) t.push(`<meta data-seo name="google-site-verification" content="${esc(site.google)}">`);
  if (site.bing) t.push(`<meta data-seo name="msvalidate.01" content="${esc(site.bing)}">`);
  if (meta.jsonld.length)
    t.push(
      `<script data-seo type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": meta.jsonld }).replace(/</g, "\\u003c")}</script>`,
    );
  return t.join("");
}

export const csp = (nonce: string, host: string) =>
  [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'`,
    "style-src 'self' 'unsafe-inline'", // atributos style do React (animações e transições)
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src https://www.youtube-nocookie.com https://player.vimeo.com", // tipo Vídeos (app/tipos.ts embedDoVideo)
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(host === "localhost" || host === "127.0.0.1" ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

const escapar = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * "?previa-tema=<id>": quem está logado no painel vê o site com as cores, fontes e fundo do tema, sem ativar.
 * Fontes do Google que faltam são instaladas; se não der, a prévia usa as fontes atuais.
 */
async function previaDoTema(req: Request, env: Env, atual: Config["aparencia"]) {
  const id = new URL(req.url).searchParams.get("previa-tema");
  if (!id || !/^[0-9a-f-]{36}$/.test(id) || !(await sessaoValida(env.DB, tokenDoPedido(req)))) return null;
  const row = await env.DB.prepare("SELECT nome, dados, fundo FROM temas WHERE id = ?").bind(id).first<{ nome: string; dados: string; fundo: string | null }>();
  if (!row) return null;
  const d = JSON.parse(row.dados) as Pick<TemaJson, "cores" | "fontes" | "fundo">;
  let fontes = atual.fontes;
  try {
    fontes = await resolverFontes(env, d.fontes);
  } catch {}
  return { nome: row.nome, aparencia: { ...atual, cores: d.cores, fontes, fundo: { imagem: row.fundo, modo: d.fundo?.modo ?? "cobrir" } } as Config["aparencia"] };
}

const FAIXA: Record<Lang, [string, string, string]> = {
  pt: ["Prévia do tema", "Ativar no painel", "Sair da prévia"],
  en: ["Theme preview", "Activate in the dashboard", "Leave preview"],
  it: ["Anteprima del tema", "Attiva nella bacheca", "Esci dall'anteprima"],
  es: ["Vista previa del tema", "Activar en el escritorio", "Salir de la vista previa"],
};
/** Faixa fixa da prévia: HTML puro, sem script. */
function faixaDaPrevia(nome: string, lang: Lang, resto: string) {
  const [titulo, ativar, sair] = FAIXA[lang];
  const caminho = (lang === "pt" ? "" : `/${lang}`) + resto;
  const link = "color:inherit;text-decoration:underline;text-underline-offset:3px";
  return (
    `<div data-previa-tema role="status" style="position:fixed;z-index:2147483647;left:50%;bottom:16px;transform:translateX(-50%);display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center;max-width:calc(100vw - 24px);padding:10px 18px;border-radius:999px;background:#111;color:#fff;font:14px/1.35 system-ui,sans-serif;box-shadow:0 8px 28px rgb(0 0 0 / .3)">` +
    `<span>${titulo}: <b>${escapar(nome)}</b></span><a href="/admin#/aparencia/temas" style="${link}">${ativar}</a><a href="${escapar(caminho || "/")}" style="${link}">${sair}</a></div>`
  );
}

/** Página HTML do site com o <head> preenchido. */
export async function paginaComSeo(req: Request, env: Env, base: string): Promise<Response> {
  // Sem "já tenho esta versão" (304): a página leva um número de segurança novo a cada visita, então nunca pode
  // ser reaproveitada do cache do navegador.
  const sem304 = new Headers(req.headers);
  sem304.delete("if-none-match");
  sem304.delete("if-modified-since");
  const res = await env.ASSETS.fetch(new Request(req.url, { method: req.method, headers: sem304 }));
  if (!(res.headers.get("content-type") ?? "").includes("text/html")) return res;
  const [lang, resto] = separar(new URL(req.url).pathname);
  const [s, cfg] = await Promise.all([site(env.DB, lang), lerConfig(env.DB)]);
  const previa = await previaDoTema(req, env, cfg.aparencia);
  const aparencia = previa?.aparencia ?? cfg.aparencia;
  const instaladas = await fontesDe(env.DB, aparencia.fontes);
  const langs: Lang[] = ["pt", ...cfg.idiomas.ativos];
  // Idioma desligado no painel: o endereço não existe.
  const meta: Meta = langs.includes(lang)
    ? await metaDaRota(env.DB, base, lang, resto, s, cfg)
    : { status: 404, title: `404 | ${s.name}`, description: "", image: null, noindex: true, type: "website", jsonld: [] };
  const head = tags(meta, base, lang, resto, { name: s.name, google: s.seo?.google, bing: s.seo?.bing }, langs);
  // CSP: só roda script do próprio site e os poucos embutidos na página, marcados com um número novo a cada visita.
  const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
  const out = new HTMLRewriter()
    .on("html", { element: (e) => void e.setAttribute("lang", LOCALE[lang]) })
    // Cores e fontes do painel antes do SEO; sem camada CSS, valem por cima das do tema.
    .on("head", { element: (e) => void e.append(`<style data-aparencia>${estiloDaAparencia(aparencia, instaladas)}</style>${head}`, { html: true }) })
    .on("script", { element: (e) => void e.setAttribute("nonce", nonce) })
    .on("body", { element: (e) => void (previa && e.append(faixaDaPrevia(previa.nome, lang, resto), { html: true })) })
    .on('link[rel="icon"]', {
      element: (e) => {
        // O painel leva sempre o ícone do sistema (Wolf Press); o site, o escolhido em Aparência.
        if ((resto === "/admin" || resto.startsWith("/admin/")) && cfg.aparencia.painel === "sistema") {
          e.setAttribute("href", "/wolf-press-64.png");
          e.setAttribute("type", "image/png");
        }
        else if (cfg.aparencia.icone) {
          e.setAttribute("href", `/api/media/${cfg.aparencia.icone}`);
          e.removeAttribute("type");
        }
      },
    })
    .transform(res);
  const h = new Headers(out.headers);
  h.set("cache-control", "no-store");
  h.delete("etag");
  h.delete("last-modified");
  h.set("content-security-policy", csp(nonce, env.LOCAL_DEV === "1" ? "localhost" : new URL(req.url).hostname));
  return new Response(out.body, { status: meta.status === 404 ? 404 : res.status, headers: h });
}

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** sitemap.xml com os idiomas ligados de cada endereço público. */
export async function sitemap(env: Env, base: string) {
  const cfg = await lerConfig(env.DB);
  const langs: Lang[] = ["pt", ...cfg.idiomas.ativos];
  const db = env.DB;
  const agora = new Date().toISOString();
  const [posts, paginas, itens, site] = await Promise.all([
    db.prepare("SELECT slug, updated_at, seo FROM posts WHERE published = 1 AND published_at <= ? ORDER BY published_at DESC").bind(agora).all<Record<string, string>>(),
    db.prepare("SELECT id, slug, tipo, seo, updated_at FROM paginas WHERE published = 1 ORDER BY slug").all<Record<string, string>>(),
    db.prepare("SELECT i.id, i.slug, i.seo, i.updated_at, p.slug AS pagina, p.tipo FROM items i JOIN paginas p ON p.id = i.pagina_id WHERE i.published = 1 AND p.published = 1").all<Record<string, string>>(),
    db.prepare("SELECT updated_at FROM pages WHERE key = 'site'").first<{ updated_at: string }>(),
  ]);
  const naoIndexa = (s?: string) => (json(s) as Seo).noindex === true;
  const propria = (t: string) => { const x = tipoDe(t); return !!x && !!x.itens && x.itens.paginaPropria; };
  const lista: { path: string; mod?: string }[] = [
    { path: "/", mod: site?.updated_at },
    ...paginas.results.filter((p) => !naoIndexa(p.seo)).map((p) => ({ path: `/${p.slug}`, mod: p.updated_at })),
    ...posts.results.filter((p) => !naoIndexa(p.seo)).map((p) => ({ path: `/materias/${p.slug}`, mod: p.updated_at })),
    ...itens.results.filter((i) => propria(i.tipo!) && !naoIndexa(i.seo)).map((i) => ({ path: `/${i.pagina}/${i.slug || i.id}`, mod: i.updated_at })),
  ];
  const urls = lista.flatMap(({ path, mod }) =>
    langs.map(
      (l) =>
        `<url><loc>${xml(base + comLang(l, path))}</loc>${mod ? `<lastmod>${mod.slice(0, 10)}</lastmod>` : ""}${langs.map(
          (a) => `<xhtml:link rel="alternate" hreflang="${LOCALE[a]}" href="${xml(base + comLang(a, path))}"/>`,
        ).join("")}</url>`,
    ),
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${urls.join("")}</urlset>`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } },
  );
}

export const robots = (base: string, escondido = false) =>
  new Response(escondido ? "User-agent: *\nDisallow: /\n" : `User-agent: *\nAllow: /\nAllow: /api/media/\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n# Resumo do site para assistentes de IA: ${base}/llms.txt\n`, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" },
  });
