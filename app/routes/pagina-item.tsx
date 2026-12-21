import type { Route } from "./+types/pagina-item";
import { api, qLang, tituloSite, type Item, type Pagina } from "../api";
import { langDoCaminho } from "../i18n";
import Projeto from "../modelos/projeto";
import { ItemPagina } from "../modelos/produtos";
import { semPagina } from "./pagina";
import { EXT } from "../extensoes";

/** Página própria de um item (portfólio, produtos, eventos e cursos): o item e, no portfólio, alguns outros da mesma página. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const url = new URL(request.url);
  const q = qLang(langDoCaminho(url.pathname));
  const p = encodeURIComponent(params.pagina);
  const [r, lista] = await Promise.all([
    api<{ pagina: Pagina; item: Item }>(`/paginas/${p}/${encodeURIComponent(params.item)}${q}`).catch((e) => semPagina(e, url)),
    api<{ itens: Item[] }>(`/paginas/${p}${q}`).catch(() => ({ itens: [] as Item[] })),
  ]);
  return { ...r, outros: lista.itens.filter((x) => x.id !== r.item.id).slice(0, 3) };
}

export function meta({ loaderData, matches }: Route.MetaArgs): { title: string }[] {
  return [
  { title: loaderData ? tituloSite(loaderData.item.seo?.title || loaderData.item.title, matches) : "" },
];
}

export default function ItemDaPagina({ loaderData: { pagina, item, outros } }: Route.ComponentProps) {
  const Propria = EXT.paginaDoItem?.[pagina.tipo];
  if (Propria) return <Propria key={item.id} pagina={pagina} it={item} outros={outros} />;
  if (pagina.tipo !== "portfolio") return <ItemPagina key={item.id} pagina={pagina} it={item} />;
  return <Projeto key={item.id} pagina={pagina} it={item} outros={outros} />;
}
