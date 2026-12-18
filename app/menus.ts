/**
 * Menus do site no estilo do WordPress (Aparência → Menus): itens que apontam para a página inicial, uma página
 * criada (pelo id, para sobreviver a troca de endereço), uma categoria ou um link; um nível de submenu.
 */
import type { Config } from "../worker/config";
import type { Idioma } from "./tipos";

export type ItemMenu = Config["menus"]["principal"][number];
export type ItemVisivel = { to: string; nome: string; filhos: ItemVisivel[] };
type PaginaDoMenu = { id: string; slug: string; title: string };
type CategoriaDoMenu = { chave: string; nomes: Record<Idioma, string> };

/** Itens prontos para mostrar: página em rascunho/apagada some (com os filhos dela); rótulo vazio = nome da página. */
export function itensDoMenu(menu: readonly ItemMenu[], paginas: readonly PaginaDoMenu[], categorias: readonly CategoriaDoMenu[], t: { inicio: string }, lang: Idioma): ItemVisivel[] {
  const um = (it: ItemMenu): ItemVisivel | null => {
    const rotulo = it.rotulo[lang] || it.rotulo.pt;
    const filhos = () => (it.filhos ?? []).map(um).filter((x): x is ItemVisivel => !!x);
    if (it.tipo === "inicio") return { to: "/", nome: it.rotulo[lang] || t.inicio, filhos: filhos() };
    if (it.tipo === "link") return { to: it.ref, nome: rotulo || it.ref, filhos: filhos() };
    if (it.tipo === "categoria") {
      const c = categorias.find((x) => x.chave === it.ref);
      return c ? { to: `/categorias/${c.chave}`, nome: it.rotulo[lang] || c.nomes[lang] || c.nomes.pt, filhos: filhos() } : null;
    }
    const p = paginas.find((x) => x.id === it.ref);
    return p ? { to: `/${p.slug}`, nome: it.rotulo[lang] || p.title, filhos: filhos() } : null;
  };
  return menu.map(um).filter((x): x is ItemVisivel => !!x);
}

/** Link interno (começa com "/") ou externo (https). */
export const linkExterno = (to: string) => !to.startsWith("/");
