import type { Route } from "./+types/categoria";
import { api, qLang, tituloSite, type Lista, type Pagina } from "../api";
import { DICT, langDoCaminho } from "../i18n";
import Noticias from "../modelos/noticias";
import NaoEncontrado from "./nao-encontrado";
import { useSite } from "./publico";

/** Matérias de uma categoria (Matérias → Categorias), no desenho da página de notícias. */
export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const lang = langDoCaminho(new URL(request.url).pathname);
  return api<Lista>(`/posts?limit=20&tema=${encodeURIComponent(params.chave)}${qLang(lang, "&")}`);
}

const nomeDa = (matches: readonly unknown[], chave: string, lang: keyof typeof DICT) => {
  type M = { loaderData?: { config?: { categorias?: { lista: { chave: string; nomes: Record<string, string> }[] } } } } | undefined;
  const c = (matches as M[]).map((m) => m?.loaderData?.config?.categorias).find(Boolean)?.lista.find((x) => x.chave === chave);
  return c ? c.nomes[lang] || c.nomes.pt! : "";
};

export function meta({ params, location, matches }: Route.MetaArgs): { title: string }[] {
  return [
  { title: tituloSite(nomeDa(matches, params.chave, langDoCaminho(location.pathname)) || "404", matches) },
];
}

export default function Categoria({ loaderData, params }: Route.ComponentProps) {
  const { config } = useSite();
  const c = config.categorias.lista.find((x) => x.chave === params.chave);
  if (!c) return <NaoEncontrado />;
  return <CategoriaLista nome={c.nomes} chave={c.chave} posts={loaderData} />;
}

function CategoriaLista({ nome, chave, posts }: { nome: Record<string, string>; chave: string; posts: Lista }) {
  const lang = langDoCaminho(typeof location === "undefined" ? "/" : location.pathname);
  const pagina: Pagina = { id: `categoria-${chave}`, slug: `categorias/${chave}`, tipo: "noticias", modelo: "reflexoes", title: nome[lang] || nome.pt!, lead: "", body: "", foto: null, opcoes: { categorias: [chave] }, seo: null, published: true };
  return <Noticias key={chave} pagina={pagina} itens={[]} posts={posts} />;
}
