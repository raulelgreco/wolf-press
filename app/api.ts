/** Tipos e chamadas à API (mesma origem: /api). */
export type Link = { label: string; url: string };
/** SEO de uma página: campos vazios = o site usa título, resumo e capa do conteúdo. */
export type Seo = { title: string; description: string; image: string | null; keyword: string; noindex: boolean };
export const SEO_VAZIO: Seo = { title: "", description: "", image: null, keyword: "", noindex: false };
export type SiteSeo = { image: string | null; google: string; bing: string; secoes: Partial<Record<"inicio" | "noticias" | "artigos" | "atuacao" | "palestras" | "projetos", string>> };
export type Site = { name: string; tagline: string; intro: string; email: string; telefone?: string; whatsapp?: string; horario?: string; links: Link[]; seo?: SiteSeo };
export type Sobre = { title: string; lead: string; body: string; photo: string | null; seo?: Seo };
export type Contato = { title: string; body: string; seo?: Seo };
export type Privacidade = { title: string; body: string; seo?: Seo };
export type PaginaAtuacao = { title: string; lead: string; body: string; fim: string; seo?: Seo };
export type { Config } from "../worker/config";
export type ConfigPublica = Omit<import("../worker/config").Config, "email">;
export type SiteData = { site: Site; sobre: Sobre; contato: Contato; privacidade: Privacidade; atuacao: PaginaAtuacao; config: ConfigPublica; paginas: { id: string; slug: string; title: string; tipo: string }[] };
export type Post = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  cover: string | null;
  published: boolean;
  publishedAt: string | null;
  updatedAt: string;
  tema: string | null;
  subtema: string | null;
  /** Resumo escrito pela IA (null enquanto não há chave ou ainda não foi feito). */
  resumoIa: string | null;
  seo: Seo | null;
  /** Curtidas como o público vê (escala em worker/estatisticas.ts). */
  curtidas: number;
  /** Autor escolhido (null = o padrão). */
  authorId: string | null;
  /** Quem aparece como autor: o escolhido ou o padrão. */
  autor: { id: string; nome: string; foto: string | null } | null;
};
export type Autor = { id: string; name: string; photo: string | null; bio: string; links: { label: string; url: string }[]; padrao: boolean; posts: number };
export type Kind = "artigo" | "atuacao" | "palestra" | "projeto";
export type Item = {
  id: string;
  kind: Kind;
  title: string;
  subtitle: string;
  place: string;
  date: string;
  url: string;
  image: string | null;
  body: string;
  sort: number;
  published: boolean;
  slug: string;
  seo: Seo | null;
  tipo: "" | "artigo" | "evento" | "livro" | "capitulo" | "academico" | "area" | "trabalho" | "catalogo" | "info" | "texto" | "email" | "telefone" | "paragrafo" | "opcoes";
  pagina_id?: string | null;
  extra: { fim?: string; galeria?: string[]; arquivo?: string | null; preco?: string; botao?: { rotulo: string; link: string }; categoria?: string; destaque?: boolean; obrigatorio?: boolean; video?: string; organizadores?: string; cobranca?: { valor: number; inclusos: number; adicional: number } };
};

/** Página criada no painel (B4); o tipo e o modelo escolhem o desenho (app/tipos.ts, app/modelos/). */
export type Pagina = {
  id: string;
  slug: string;
  tipo: string;
  modelo: string;
  title: string;
  lead: string;
  body: string;
  foto: string | null;
  opcoes: { categorias?: string[]; fim?: string };
  seo: Seo | null;
  published: boolean;
};
export type Lista = { posts: Post[]; more: boolean };
/** O que cada modelo recebe: a página, os itens dela e, nas de notícias, a primeira leva de matérias. */
export type Arquivos = Record<string, { name: string; mime: string; bytes: number }>;
export type PropsModelo = { pagina: Pagina; itens: Item[]; posts?: Lista; arquivos?: Arquivos };

/** Título da aba igual ao que o servidor manda ao Google: "Página | nome do site". */
export const tituloSite = (t: string, matches: readonly unknown[]) => {
  type M = { data?: { site?: { name?: string } }; loaderData?: { site?: { name?: string } } } | undefined;
  const nome = (matches as M[]).map((m) => m?.loaderData ?? m?.data).find((d) => d?.site?.name)?.site?.name;
  return nome ? `${t} | ${nome}` : t;
};
export type Message = { id: string; name: string; email: string; subject: string; body: string; read: number; created_at: string };

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public campos: Record<string, string> = {},
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(`/api${path}`, {
    ...rest,
    credentials: "same-origin",
    headers: json !== undefined ? { "content-type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = (await res.json().catch(() => ({}))) as { erro?: string; campos?: Record<string, string> };
  if (!res.ok) throw new ApiError(data.erro ?? "Não foi possível falar com o servidor", res.status, data.campos);
  return data as T;
}

export const mediaUrl = (id: string | null) => (id ? `/api/media/${id}` : undefined);

export const fmtData = (
  iso: string | null,
  opts: Intl.DateTimeFormatOptions = { dateStyle: "long" },
  locale = "pt-BR",
) => (iso ? new Intl.DateTimeFormat(locale, { timeZone: "America/Sao_Paulo", ...opts }).format(new Date(iso)) : "");

/** "2026-03-14" → "14 de março de 2026"; outros formatos (ex.: "2025") ficam como estão. */
export const fmtDia = (s: string, locale = "pt-BR") =>
  // Data impossível (mês 13) ficaria "Invalid Date" e derrubaria a página: mostra como foi escrita.
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(`${s}T12:00:00Z`)) ? fmtData(`${s}T12:00:00Z`, { dateStyle: "long" }, locale) : s;

/** Período "14 de março de 2027 – 16 de março de 2027"; só a data de início se não houver data final. */
export const fmtPeriodo = (inicio: string, fim: string | undefined, locale = "pt-BR") =>
  [inicio, fim && fim !== inicio ? fim : ""].filter(Boolean).map((d) => fmtDia(d, locale)).join(" – ");

/** Parâmetro de idioma para a API a partir do :lang da rota ("" em português). */
export const qLang = (lang: string | undefined, sep: "?" | "&" = "?") =>
  lang === "en" || lang === "it" || lang === "es" ? `${sep}lang=${lang}` : "";

/** Endereço da página de um projeto: o slug, ou o id quando não há slug. */
export const enderecoItem = (pagina: Pick<Pagina, "slug">, it: Pick<Item, "slug" | "id">) => `/${pagina.slug}/${it.slug || it.id}`;

/** Primeiro parágrafo do texto, sem marcações: resumo do cartão e abertura da página do projeto. */
export function primeiroParagrafo(md: string) {
  const bloco = md.replace(/\r\n?/g, "\n").split(/\n\s*\n/).map((b) => b.trim()).find((b) => b && !/^(#|!\[|-\s|\d+\.\s|>|```)/.test(b));
  return {
    texto: (bloco ?? "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/[*`]/g, "").replace(/\s+/g, " "),
    resto: bloco ? md.replace(bloco, "").trim() : md,
  };
}

/** Centavos para "R$ 350,00". */
export const fmtReais = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
