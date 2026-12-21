/**
 * Configuração do site feita no painel (aparência, rodapé, idiomas, e-mail), guardada na tabela config (chave → JSON).
 * A migração 0016 grava os valores de aparência do primeiro site feito com o sistema.
 * CONFIG_PADRAO é o ponto de partida neutro de um cliente novo e cobre qualquer campo que falte no banco.
 */
import { z } from "zod";
import { familiaCss, FONTES, fontFaces, RE_GOOGLE, type FonteInstalada } from "../app/fontes";
import { CONFIG_PADRAO } from "../app/config-padrao";

export { FONTES };

const cor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use uma cor no formato #rrggbb")
  .transform((v) => v.toLowerCase());
const midia = z.uuid();
const url = z.union([z.literal(""), z.url({ protocol: /^https$/ }).max(500)]);

const chaves = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const Aparencia = z.object({
  cores: z.object({
    papel: cor,
    creme: cor,
    terra: cor,
    terraEscura: cor,
    mar: cor,
    marEscuro: cor,
    lima: cor,
    limaClara: cor,
  }),
  // Chave das empacotadas ou "g:<id>" de uma fonte do Google instalada (o salvamento confere se existe).
  fontes: z.object({
    titulos: z.union([z.enum(chaves(FONTES.titulos)), z.string().regex(RE_GOOGLE)]),
    texto: z.union([z.enum(chaves(FONTES.texto)), z.string().regex(RE_GOOGLE)]),
    marca: z.union([z.enum(chaves(FONTES.marca)), z.string().regex(RE_GOOGLE)]),
  }),
  logo: z.object({ simbolo: z.string().trim().max(3), imagem: midia.nullable() }),
  emblema: z.union([z.literal("lobo"), z.literal("nenhum"), midia]),
  icone: midia.nullable(),
  mascote: z.union([z.literal("lobo"), z.literal("nenhum"), midia]),
  // Marca do painel, login e barra de administração: a do sistema (Wolf Press) ou a do próprio site.
  painel: z.enum(["sistema", "site"]),
  // Imagem de fundo do site (do tema): atrás do conteúdo, sobre a cor papel.
  fundo: z.object({ imagem: midia.nullable(), modo: z.enum(["cobrir", "repetir"]) }),
  // Tema de onde vieram cores, fontes e fundo (Aparência → Temas); null = visual feito à mão.
  tema: z.uuid().nullable(),
});
export const Rodape = z.object({
  credito: z.object({
    ligado: z.boolean(),
    nome: z.string().trim().max(80),
    link: url,
    logo: z.union([z.literal("agenzia"), midia]).nullable(),
  }),
});
export const Idiomas = z.object({ ativos: z.array(z.enum(["en", "it", "es"])).max(3).transform((l) => [...new Set(l)]) });
export const EmailCfg = z.object({
  smtpHost: z.string().trim().max(200),
  smtpUser: z.string().trim().max(200),
  avisoPara: z.union([z.literal(""), z.email().max(200)]),
});

const chaveCat = z.string().regex(/^[a-z0-9-]{1,40}$/, "Use só letras minúsculas, números e hífen");
const nomeCat = z.string().trim().max(60);
const NomesCat = z.object({ pt: nomeCat.min(1, "Escreva o nome em português"), en: nomeCat, it: nomeCat, es: nomeCat });
const semRepetir = (l: { chave: string }[]) => new Set(l.map((x) => x.chave)).size === l.length;
// Categorias das matérias (no banco e na API: tema/subtema). Cor = par de cores da paleta da etiqueta.
export const Categorias = z.object({
  lista: z
    .array(
      z.object({
        chave: chaveCat,
        nomes: NomesCat,
        cor: z.enum(["terra", "mar", "lima", "creme"]),
        subtemas: z.array(z.object({ chave: chaveCat, nomes: NomesCat })).max(200).refine(semRepetir, "Subcategoria repetida"),
      }),
    )
    .max(30)
    .refine(semRepetir, "Categoria repetida"),
});
export type Categoria = z.infer<typeof Categorias>["lista"][number];

const textos = (max: number) => z.object({ pt: z.string().trim().max(max), en: z.string().trim().max(max), it: z.string().trim().max(max), es: z.string().trim().max(max) });
// Item de menu: "link" só https:// ou caminho do próprio site ("/x", nunca "//x"); um nível de submenu.
const itemBase = {
  tipo: z.enum(["inicio", "pagina", "categoria", "link"]),
  ref: z.string().trim().max(300),
  rotulo: textos(60),
};
const linkSeguro = (i: { tipo: string; ref: string }) => i.tipo !== "link" || /^https:\/\/[^\s]+$/.test(i.ref) || /^\/(?![/\\])[^\s\\]*$/.test(i.ref);
const ItemFilho = z.strictObject({ ...itemBase, filhos: z.array(z.never()).max(0).default([]) }).refine(linkSeguro, "Link precisa começar com https:// ou /");
const ItemMenuZ = z.strictObject({ ...itemBase, filhos: z.array(ItemFilho).max(30).default([]) }).refine(linkSeguro, "Link precisa começar com https:// ou /");
export const Menus = z.object({ principal: z.array(ItemMenuZ).max(30), rodape: z.array(ItemMenuZ).max(30) });

/** Contas de autor (chamadas para publicação): desligadas até a editora ligar no painel. */
export const Contas = z.object({ ativo: z.boolean() });
export const ESQUEMAS = { aparencia: Aparencia, rodape: Rodape, idiomas: Idiomas, email: EmailCfg, categorias: Categorias, menus: Menus, contas: Contas } as const;
export type ChaveConfig = keyof typeof ESQUEMAS;
export type Config = { [K in ChaveConfig]: z.infer<(typeof ESQUEMAS)[K]> };

export { CONFIG_PADRAO };

const objeto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** Padrão com o que veio do banco por cima, campo a campo (listas são trocadas inteiras). */
function juntar(padrao: unknown, salvo: unknown): unknown {
  if (!objeto(padrao) || !objeto(salvo)) return salvo === undefined ? padrao : salvo;
  return Object.fromEntries(Object.entries(padrao).map(([k, v]) => [k, juntar(v, salvo[k])]));
}

export async function lerConfig(db: D1Database): Promise<Config> {
  const { results } = await db.prepare("SELECT key, data FROM config").all<{ key: string; data: string }>();
  const salvo = Object.fromEntries(results.map((r) => [r.key, r.data]));
  const out = {} as Record<ChaveConfig, unknown>;
  for (const k of Object.keys(ESQUEMAS) as ChaveConfig[]) {
    let dado: unknown;
    try {
      dado = salvo[k] ? JSON.parse(salvo[k]) : undefined;
    } catch {
      dado = undefined;
    }
    const r = ESQUEMAS[k].safeParse(juntar(CONFIG_PADRAO[k], dado));
    out[k] = r.success ? r.data : CONFIG_PADRAO[k];
  }
  return out as Config;
}

const rgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`;
};
/** Variáveis de cor e fonte que o Worker põe no <head>; as cores já passaram pela validação #rrggbb. */
export function estiloDaAparencia(a: Config["aparencia"], instaladas: readonly FonteInstalada[] = []): string {
  const c = a.cores;
  const vars: [string, string][] = [
    ["--color-papel", c.papel],
    ["--color-creme", c.creme],
    ["--color-terra", c.terra],
    ["--color-terra-escura", c.terraEscura],
    ["--color-mar", c.mar],
    ["--color-mar-escuro", c.marEscuro],
    ["--color-lima", c.lima],
    ["--color-lima-clara", c.limaClara],
    ["--color-linha", `rgb(${rgb(c.terra)} / 0.16)`],
    ["--font-display", familiaCss(a.fontes.titulos, instaladas)],
    ["--font-texto", familiaCss(a.fontes.texto, instaladas)],
    ["--font-marca", familiaCss(a.fontes.marca, instaladas)],
  ];
  const raiz = `${fontFaces(instaladas)}:root{${vars.map(([k, v]) => `${k}:${v}`).join(";")}}`;
  const f = a.fundo;
  if (!f.imagem) return raiz;
  // O id já passou pela validação de uuid; "fixed" só na tela grande (no celular ele trava a rolagem).
  const img = `background-image:url(/api/media/${f.imagem})`;
  return f.modo === "cobrir"
    ? `${raiz}body{${img};background-size:cover;background-position:center}@media (min-width:1024px){body{background-attachment:fixed}}`
    : `${raiz}body{${img};background-repeat:repeat}`;
}

/** Idiomas ligados além do português (que é sempre ligado e fica na raiz). */
export const idiomasAtivos = async (db: D1Database) => (await lerConfig(db)).idiomas.ativos;

/**
 * Servidor e destino do aviso de contato: o que estiver vazio no painel usa a variável do servidor.
 * A senha secreta SMTP_PASS só vai para o servidor das variáveis: se o painel trocar o servidor, não há envio
 * (senão quem entrasse no painel poderia apontar para um servidor seu e receber a senha).
 */
export const dadosSmtp = (env: Env, cfg: Config["email"]) => {
  const host = cfg.smtpHost || env.SMTP_HOST;
  return {
    host,
    user: cfg.smtpUser || env.SMTP_USER,
    pass: host === env.SMTP_HOST ? env.SMTP_PASS : undefined,
    para: cfg.avisoPara || env.ADMIN_EMAIL,
  };
};
