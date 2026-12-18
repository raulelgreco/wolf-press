/**
 * Categorias das matérias (no banco e na API: tema/subtema), editadas no painel em Matérias → Categorias
 * e guardadas na configuração (chave "categorias"). O banco das matérias guarda só as chaves.
 */
import type { Lang } from "./i18n";
import type { Categoria } from "../worker/config";

export type { Categoria };

/** Lista para os seletores do painel (nomes em português, subcategorias em ordem alfabética). */
export const opcoesTemas = (lista: Categoria[]) =>
  lista.map((c) => ({
    chave: c.chave,
    nome: c.nomes.pt,
    subtemas: c.subtemas.map((s) => ({ chave: s.chave, nome: s.nomes.pt })).sort((a, b) => a.nome.localeCompare(b.nome, "pt")),
  }));

/** Nomes da categoria e da subcategoria no idioma pedido (vazio → português); null quando não há categoria. */
export function nomesTema(lista: Categoria[], tema: string | null | undefined, subtema: string | null | undefined, lang: Lang) {
  const t = tema ? lista.find((x) => x.chave === tema) : undefined;
  if (!t) return null;
  const s = t.subtemas.find((x) => x.chave === subtema);
  return { tema: t.nomes[lang] || t.nomes.pt, subtema: s ? s.nomes[lang] || s.nomes.pt : null };
}
