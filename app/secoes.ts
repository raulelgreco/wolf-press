/**
 * Seções do site (menu): ordem, ligada/desligada, nome e frase de abertura por idioma, editadas em
 * Aparência → Menu e seções. Endereços fixos. Nome ou frase vazios = texto padrão do dicionário.
 */
import type { Config } from "../worker/config";

export const SECAO_IDS = ["inicio", "noticias", "sobre", "publicacoes", "atuacao", "palestras", "projetos", "contato"] as const;
export type SecaoId = (typeof SECAO_IDS)[number];

const vazio = { pt: "", en: "", it: "", es: "" };
export const SECOES_PADRAO = {
  ordem: [...SECAO_IDS],
  itens: Object.fromEntries(SECAO_IDS.map((id) => [id, { ativa: true, nome: vazio, texto: vazio }])) as Config["secoes"]["itens"],
};

/** Início e Reflexões (a página inicial vive das matérias) nunca desligam. */
export const secaoAtiva = (s: Config["secoes"], id: SecaoId) => id === "inicio" || id === "noticias" || s.itens[id].ativa;

/** Seção dona de um caminho sem idioma ("/projetos/x" → "projetos"); null = não é seção desligável. */
export function secaoDoCaminho(resto: string): SecaoId | null {
  const id = resto.split("/")[1] ?? "";
  return (SECAO_IDS as readonly string[]).includes(id) && id !== "inicio" ? (id as SecaoId) : null;
}

/** Endereço e chave do texto padrão (dicionário do site) de cada seção. */
export const ROTA_SECAO: Record<SecaoId, { to: string; rotulo: "inicio" | "noticias" | "sobre" | "artigos" | "atuacao" | "palestras" | "projetos" | "contato" }> = {
  inicio: { to: "/", rotulo: "inicio" },
  noticias: { to: "/noticias", rotulo: "noticias" },
  sobre: { to: "/sobre", rotulo: "sobre" },
  publicacoes: { to: "/publicacoes", rotulo: "artigos" },
  atuacao: { to: "/atuacao", rotulo: "atuacao" },
  palestras: { to: "/palestras", rotulo: "palestras" },
  projetos: { to: "/projetos", rotulo: "projetos" },
  contato: { to: "/contato", rotulo: "contato" },
};

type Rotulos = Record<(typeof ROTA_SECAO)[SecaoId]["rotulo"], string>;
type Idioma = "pt" | "en" | "it" | "es";

/** Itens do menu: ordem da configuração, só as ligadas, nome do idioma ou o padrão. */
export const secoesDoMenu = (s: Config["secoes"], t: Rotulos, lang: Idioma) =>
  s.ordem.filter((id) => secaoAtiva(s, id)).map((id) => ({ id, to: ROTA_SECAO[id].to, nome: s.itens[id].nome[lang] || t[ROTA_SECAO[id].rotulo] }));
