/** Menu do painel no estilo do WordPress e o endereço de cada tela no # da URL (/admin#/materias/nova). */
import type { Textos } from "./textos";

export const TIPOS = ["artigo", "atuacao", "palestra", "projeto"] as const;
export const PAGINAS = ["sobre", "contato", "privacidade", "atuacao"] as const;

export type TelaId = "painel" | "materias" | "midia" | "paginas" | (typeof TIPOS)[number] | "mensagens" | "aparencia" | "ferramentas" | "usuarios" | "configuracoes";
export type Rota = { tela: TelaId; sub?: string; id?: string };

type Chave = { [K in keyof Textos]: Textos[K] extends string ? K : never }[keyof Textos];
export type ItemMenu = { id: TelaId; icone: string; rotulo: Chave; subs?: { sub?: string; rotulo: Chave }[]; bolha?: "naoLidas" };

export const MENU: ItemMenu[] = [
  { id: "painel", icone: "casa", rotulo: "painel", subs: [{ rotulo: "inicio" }, { sub: "estatisticas", rotulo: "estatisticas" }] },
  { id: "materias", icone: "texto", rotulo: "menuMaterias", subs: [{ rotulo: "todasMaterias" }, { sub: "nova", rotulo: "adicionarNova" }, { sub: "categorias", rotulo: "categorias" }] },
  { id: "midia", icone: "imagem", rotulo: "midia", subs: [{ rotulo: "biblioteca" }, { sub: "enviar", rotulo: "enviarImagem" }] },
  {
    id: "paginas",
    icone: "paragrafo",
    rotulo: "paginas",
    subs: [
      { sub: "sobre", rotulo: "sobre" },
      { sub: "contato", rotulo: "contato" },
      { sub: "privacidade", rotulo: "privacidade" },
      { sub: "atuacao", rotulo: "textoDaAtuacao" },
    ],
  },
  { id: "artigo", icone: "livro", rotulo: "itArtigoTitulo", subs: [{ rotulo: "todos" }, { sub: "novo", rotulo: "adicionarNovo" }] },
  { id: "atuacao", icone: "pasta", rotulo: "itAtuacaoTitulo", subs: [{ rotulo: "todos" }, { sub: "novo", rotulo: "adicionarNovo" }] },
  { id: "palestra", icone: "microfone", rotulo: "itPalestraTitulo", subs: [{ rotulo: "todos" }, { sub: "novo", rotulo: "adicionarNovo" }] },
  { id: "projeto", icone: "foguete", rotulo: "itProjetoTitulo", subs: [{ rotulo: "todos" }, { sub: "novo", rotulo: "adicionarNovo" }] },
  { id: "mensagens", icone: "envelope", rotulo: "mensagens", bolha: "naoLidas" },
  { id: "aparencia", icone: "pincel", rotulo: "aparencia", subs: [{ sub: "personalizar", rotulo: "personalizar" }, { sub: "secoes", rotulo: "menuESecoes" }, { sub: "rodape", rotulo: "rodape" }] },
  { id: "ferramentas", icone: "ferramenta", rotulo: "ferramentas", subs: [{ sub: "lixeira", rotulo: "lixeira" }] },
  { id: "usuarios", icone: "pessoa", rotulo: "usuarios", subs: [{ sub: "perfil", rotulo: "seuPerfil" }, { sub: "autores", rotulo: "autores" }] },
  {
    id: "configuracoes",
    icone: "engrenagem",
    rotulo: "configuracoes",
    subs: [
      { sub: "geral", rotulo: "geral" },
      { sub: "idiomas", rotulo: "idiomasDoSite" },
      { sub: "email", rotulo: "emailTitulo" },
      { sub: "ia", rotulo: "iaTraducao" },
    ],
  },
];

// Subtelas aceitas: "" = a tela sem sub; com "+id" exige um id depois (editar/abc).
const SUBS: Record<TelaId, readonly string[]> = {
  painel: ["", "estatisticas"],
  materias: ["", "nova", "editar+id", "duplicar+id", "categorias"],
  midia: ["", "enviar"],
  paginas: PAGINAS,
  ...(Object.fromEntries(TIPOS.map((t) => [t, ["", "novo", "editar+id"]])) as Record<(typeof TIPOS)[number], string[]>),
  mensagens: [""],
  aparencia: ["personalizar", "secoes", "rodape"],
  ferramentas: ["lixeira"],
  usuarios: ["perfil", "autores"],
  configuracoes: ["geral", "idiomas", "email", "ia"],
};

const PAINEL: Rota = { tela: "painel" };

export function lerRota(hash: string): Rota {
  let partes: string[];
  try {
    partes = hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  } catch {
    return PAINEL; // endereço com % quebrado
  }
  const [tela = "", sub = "", id = ""] = partes;
  if (!Object.hasOwn(SUBS, tela)) return PAINEL;
  const aceitas = SUBS[tela as TelaId];
  if (aceitas.includes(`${sub}+id`)) return id ? { tela: tela as TelaId, sub, id } : { tela: tela as TelaId };
  if (!aceitas.includes(sub)) return PAINEL;
  return sub ? { tela: tela as TelaId, sub } : { tela: tela as TelaId };
}

export const hrefDe = (r: Rota) => `#/${[r.tela, r.sub, r.id].filter(Boolean).map((x) => encodeURIComponent(x!)).join("/")}`;
