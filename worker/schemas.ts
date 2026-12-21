import { z } from "zod";
import { embedDoVideo } from "../app/tipos";

export const KINDS = ["artigo", "atuacao", "palestra", "projeto"] as const;
export type Kind = (typeof KINDS)[number];

const mediaId = z.uuid().nullable().default(null);
// Só https: o front transforma em link, então nada de javascript:, data: etc.
const url = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]).default("");
const text = (max: number) => z.string().trim().max(max).default("");

/** SEO de uma página: vazio = o site usa título, resumo e capa do próprio conteúdo. */
export const Seo = z
  .object({
    title: text(90),
    description: text(300),
    image: mediaId,
    keyword: text(80),
    noindex: z.boolean().default(false),
  })
  .default({ title: "", description: "", image: null, keyword: "", noindex: false });
export type SeoT = z.infer<typeof Seo>;
export const SECOES_SEO = ["inicio", "noticias", "artigos", "atuacao", "palestras", "projetos"] as const;

export const PostInput = z.object({
  title: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen")
    .max(120),
  excerpt: text(400),
  body: text(100_000),
  cover: mediaId,
  published: z.boolean().default(false),
  // Data de publicação escolhida no painel (ISO). Vazia → agora, ao publicar.
  publishedAt: z.iso.datetime().nullable().default(null),
  tema: z.string().nullable().default(null),
  subtema: z.string().nullable().default(null),
  seo: Seo,
  // Autor da matéria: null = o autor padrão; ausente = mantém o que já tinha (edição rápida não manda).
  authorId: z.uuid().nullable().optional(),
});

export const ItemInput = z.object({
  title: z.string().trim().min(1).max(300),
  subtitle: text(300),
  place: text(200),
  date: text(40),
  url,
  image: mediaId,
  body: text(20_000),
  sort: z.number().int().min(-1000).max(1000).default(0),
  published: z.boolean().default(true),
  // Endereço da página do projeto; vazio = usa o id.
  slug: z.union([z.literal(""), z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen").max(80)]).default(""),
  seo: Seo,
  // Só em Publicações: que tipo de publicação é.
  // Publicações: artigo, evento, livro, capitulo, academico. Atuação: area (cartão de área) ou trabalho (onde trabalha).
  // Formulário próprio: texto, email, telefone, paragrafo, opcoes.
  tipo: z.enum(["", "artigo", "evento", "livro", "capitulo", "academico", "area", "trabalho", "catalogo", "info", "texto", "email", "telefone", "paragrafo", "opcoes"]).default(""),
  // Campos dos tipos de página da B4 (app/tipos.ts). Botão: link https ou número de WhatsApp.
  extra: z
    .strictObject({
      fim: text(40).optional(),
      galeria: z.array(z.uuid()).max(40).optional(),
      arquivo: z.uuid().nullable().optional(),
      preco: text(40).optional(),
      botao: z.strictObject({ rotulo: text(40), link: text(300) }).optional(),
      categoria: text(60).optional(),
      destaque: z.boolean().optional(),
      obrigatorio: z.boolean().optional(),
      // Chamadas: e-mails dos organizadores (nunca vão para o site público; ver itemPublico em worker/index.ts).
      organizadores: z
        .string()
        .trim()
        .max(1000)
        .refine((v) => v.split(/[\s,;]+/).filter(Boolean).every((e) => z.email().safeParse(e).success), "Escreva e-mails separados por vírgula")
        .optional(),
      // Chamadas: cobrança do autor aprovado, em centavos (valor da publicação com N exemplares + preço do adicional).
      cobranca: z.strictObject({ valor: z.number().int().min(0).max(100_000_000), inclusos: z.number().int().min(0).max(1000), adicional: z.number().int().min(0).max(10_000_000) }).optional(),
      video: z.string().trim().max(300).refine((v) => v === "" || embedDoVideo(v) !== "", "Use um link do YouTube ou do Vimeo").optional(),
    })
    .default({}),
});

/** Endereços que pertencem ao sistema e não podem virar página. */
export const RESERVADOS = ["admin", "api", "materias", "categorias", "busca", "en", "it", "es", "pt", "assets", "instalar", "sitemap", "robots", "conta"];
const slugPagina = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use só letras minúsculas, números e hífen")
  .max(80)
  .refine((s) => !RESERVADOS.includes(s), "Endereço reservado pelo sistema");
export const PaginaInput = z.object({
  slug: slugPagina,
  tipo: z.string(),
  modelo: z.string(),
  title: z.string().trim().min(1).max(120),
  lead: text(400),
  body: text(50_000),
  foto: mediaId,
  opcoes: z.strictObject({ categorias: z.array(z.string().max(40)).max(30).optional(), fim: text(20_000).optional() }).default({}),
  seo: Seo,
  published: z.boolean().default(true),
});

const Link = z.object({ label: z.string().trim().min(1).max(40), url: z.url({ protocol: /^https$/ }).max(300) });

export const AuthorInput = z.object({
  name: z.string().trim().min(1).max(120),
  photo: mediaId,
  bio: text(400),
  links: z.array(Link).max(12).default([]),
});

export const PageInput = {
  site: z.object({
    name: z.string().trim().min(1).max(80),
    tagline: text(120),
    intro: text(400),
    email: z.union([z.literal(""), z.email().max(200)]).default(""),
    telefone: text(40),
    whatsapp: text(40),
    // Uma linha por dia ou grupo de dias: "Segunda a sexta | 08:00 - 18:00".
    horario: text(600),
    links: z.array(Link).max(12).default([]),
    // SEO geral: imagem padrão de compartilhamento, códigos de verificação e a descrição de cada seção.
    seo: z
      .object({
        image: mediaId,
        google: z.string().trim().max(100).regex(/^[A-Za-z0-9_-]*$/, "Cole só o código (letras, números, - e _)").default(""),
        bing: z.string().trim().max(100).regex(/^[A-Za-z0-9_-]*$/, "Cole só o código (letras, números, - e _)").default(""),
        secoes: z.partialRecord(z.enum(SECOES_SEO), text(300)).default({}),
      })
      .default({ image: null, google: "", bing: "", secoes: {} }),
  }),
  sobre: z.object({ title: z.string().trim().min(1).max(80), lead: text(400), body: text(50_000), photo: mediaId, seo: Seo }),
  contato: z.object({ title: z.string().trim().min(1).max(80), body: text(4000), seo: Seo }),
  privacidade: z.object({ title: z.string().trim().min(1).max(80), body: text(20_000), seo: Seo }),
  atuacao: z.object({ title: z.string().trim().min(1).max(80), lead: text(400), body: text(20_000), fim: text(20_000), seo: Seo }),
};
export type PageKey = keyof typeof PageInput;

/** Assuntos do formulário de contato (os nomes de cada idioma ficam em i18n.ts). */
export const ASSUNTOS = ["palestra", "parceria", "pesquisa", "imprensa", "duvida", "contato"] as const;
export const NOME_ASSUNTO: Record<(typeof ASSUNTOS)[number], string> = { palestra: "Palestra", parceria: "Parceria", pesquisa: "Pesquisa e orientação", imprensa: "Imprensa", duvida: "Dúvida", contato: "Outro assunto" };

export const ContactInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(200),
  subject: z.enum(ASSUNTOS),
  body: z.string().trim().min(10).max(5000),
  // Campo escondido: pessoa não preenche, robô sim.
  website: z.string().max(0).optional(),
});

export const LoginInput = z.object({ email: z.string().trim().max(200), password: z.string().min(1).max(200) });
