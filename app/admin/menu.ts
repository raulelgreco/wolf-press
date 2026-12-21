/** Menu do painel no estilo do WordPress e o endereço de cada tela no # da URL (/admin#/materias/nova). */
import type { Textos } from "./textos";

export type TelaId = "painel" | "materias" | "midia" | "paginas" | "itens" | "mensagens" | "aparencia" | "ferramentas" | "usuarios" | "configuracoes";
/** itens: id = página dona; item = id do item ou "novo" (#/itens/<página>/<item>). */
export type Rota = { tela: TelaId; sub?: string; id?: string; item?: string };

type Chave = { [K in keyof Textos]: Textos[K] extends string ? K : never }[keyof Textos];
export type ItemMenu = { id: TelaId; icone: string; rotulo: Chave; subs?: { sub?: string; rotulo: Chave }[]; bolha?: "naoLidas" | "atualizacao" };

export const MENU: ItemMenu[] = [
  { id: "painel", icone: "casa", rotulo: "painel", subs: [{ rotulo: "inicio" }, { sub: "estatisticas", rotulo: "estatisticas" }] },
  { id: "materias", icone: "texto", rotulo: "menuMaterias", subs: [{ rotulo: "todasMaterias" }, { sub: "nova", rotulo: "adicionarNova" }, { sub: "categorias", rotulo: "categorias" }] },
  { id: "midia", icone: "imagem", rotulo: "midia", subs: [{ rotulo: "biblioteca" }, { sub: "enviar", rotulo: "enviarImagem" }] },
  { id: "paginas", icone: "paragrafo", rotulo: "paginas", subs: [{ rotulo: "todasPaginas" }, { sub: "nova", rotulo: "novaPagina" }] },
  { id: "mensagens", icone: "envelope", rotulo: "mensagens", bolha: "naoLidas" },
  { id: "aparencia", icone: "pincel", rotulo: "aparencia", subs: [{ sub: "temas", rotulo: "temas" }, { sub: "personalizar", rotulo: "personalizar" }, { sub: "menus", rotulo: "menus" }, { sub: "rodape", rotulo: "rodape" }] },
  { id: "ferramentas", icone: "ferramenta", rotulo: "ferramentas", bolha: "atualizacao", subs: [{ sub: "lixeira", rotulo: "lixeira" }, { sub: "demonstracao", rotulo: "demonstracao" }, { sub: "atualizacoes", rotulo: "atualizacoes" }] },
  { id: "usuarios", icone: "pessoa", rotulo: "usuarios", subs: [{ sub: "perfil", rotulo: "seuPerfil" }, { sub: "cadastrados", rotulo: "cadastrados" }, { sub: "autores", rotulo: "autores" }] },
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

/** O editor cuida do conteúdo: sem aparência, ferramentas, configurações, cadastrados e perfil do sistema (o servidor também recusa). */
export const menuDe = (papel: string): ItemMenu[] =>
  papel !== "editor"
    ? MENU
    : MENU.filter((m) => !["aparencia", "ferramentas", "configuracoes"].includes(m.id)).map((m) => (m.id === "usuarios" ? { ...m, subs: m.subs!.filter((s) => s.sub === "autores") } : m));

// Subtelas aceitas: "" = a tela sem sub; com "+id" exige um id depois (editar/abc).
const SUBS: Record<TelaId, readonly string[]> = {
  painel: ["", "estatisticas"],
  materias: ["", "nova", "editar+id", "duplicar+id", "categorias"],
  midia: ["", "enviar"],
  paginas: ["", "nova", "editar+id"],
  itens: [],
  mensagens: [""],
  aparencia: ["personalizar", "temas", "menus", "rodape"],
  ferramentas: ["lixeira", "demonstracao", "atualizacoes"],
  usuarios: ["perfil", "cadastrados", "autores"],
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
  if (tela === "itens") return sub ? { tela: "itens", id: sub, ...(id ? { item: id } : {}) } : PAINEL;
  if (!Object.hasOwn(SUBS, tela)) return PAINEL;
  const aceitas = SUBS[tela as TelaId];
  if (aceitas.includes(`${sub}+id`)) return id ? { tela: tela as TelaId, sub, id } : { tela: tela as TelaId };
  if (!aceitas.includes(sub)) return PAINEL;
  return sub ? { tela: tela as TelaId, sub } : { tela: tela as TelaId };
}

export const hrefDe = (r: Rota) => `#/${[r.tela, r.sub, r.id, r.item].filter(Boolean).map((x) => encodeURIComponent(x!)).join("/")}`;
