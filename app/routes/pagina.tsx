import type { ComponentType } from "react";
import { redirect } from "react-router";
import type { Route } from "./+types/pagina";
import { api, ApiError, qLang, tituloSite, type Arquivos, type Item, type Lista, type Pagina, type PropsModelo } from "../api";
import { comLang, langDoCaminho } from "../i18n";
import { EXT } from "../extensoes";

type Modulo = { default: ComponentType<PropsModelo> };
/** Desenho de cada "tipo/modelo" (app/tipos.ts). Carregado sob demanda, como as rotas. */
const NUCLEO: Record<string, () => Promise<Modulo>> = {
  "noticias/reflexoes": () => import("../modelos/noticias"),
  "texto/sobre": () => import("../modelos/sobre"),
  "texto/simples": () => import("../modelos/texto"),
  "publicacoes/agrupada": () => import("../modelos/artigos"),
  "trajetoria/areas": () => import("../modelos/atuacao"),
  "palestras/catalogo": () => import("../modelos/palestras"),
  "portfolio/projetos": () => import("../modelos/projetos"),
  "portfolio/grade": () => import("../modelos/portfolio"),
  "portfolio/mosaico": () => import("../modelos/portfolio"),
  "galeria/mosaico": () => import("../modelos/galeria"),
  "galeria/grade": () => import("../modelos/galeria"),
  "produtos/grade": () => import("../modelos/produtos"),
  "produtos/lista": () => import("../modelos/produtos"),
  "repositorio/lista": () => import("../modelos/repositorio"),
  "noticias/grade": () => import("../modelos/noticias"),
  "contato/formulario": () => import("../modelos/contato"),
  "equipe/grade": () => import("../modelos/equipe"),
  "equipe/lista": () => import("../modelos/equipe"),
  "servicos/cartoes": () => import("../modelos/servicos"),
  "servicos/lista": () => import("../modelos/servicos"),
  "planos/colunas": () => import("../modelos/planos"),
  "perguntas/sanfona": () => import("../modelos/perguntas"),
  "perguntas/lista": () => import("../modelos/perguntas"),
  "depoimentos/grade": () => import("../modelos/depoimentos"),
  "depoimentos/lista": () => import("../modelos/depoimentos"),
  "eventos/lista": () => import("../modelos/eventos"),
  "eventos/grade": () => import("../modelos/eventos"),
  "cursos/grade": () => import("../modelos/cursos"),
  "cursos/lista": () => import("../modelos/cursos"),
  "linhadotempo/vertical": () => import("../modelos/linhadotempo"),
  "institucional/alternado": () => import("../modelos/institucional"),
  "institucional/cartoes": () => import("../modelos/institucional"),
  "clientes/logos": () => import("../modelos/clientes"),
  "clientes/faixa": () => import("../modelos/clientes"),
  "videos/grade": () => import("../modelos/videos"),
  "videos/lista": () => import("../modelos/videos"),
  "podcast/lista": () => import("../modelos/podcast"),
  "links/botoes": () => import("../modelos/links"),
  "vagas/lista": () => import("../modelos/vagas"),
  "cardapio/secoes": () => import("../modelos/cardapio"),
  "glossario/alfabetico": () => import("../modelos/glossario"),
  "documentos/tabela": () => import("../modelos/documentos"),
  "unidades/cartoes": () => import("../modelos/unidades"),
  "apresentacao/landing": () => import("../modelos/apresentacao"),
  "formulario/simples": () => import("../modelos/formulario"),
};
/** Os desenhos do núcleo e os das extensões (um desenho de extensão pode trocar o do núcleo). */
export const juntarModelos = (nucleo: Record<string, () => Promise<Modulo>>, ext: Record<string, ComponentType<PropsModelo>> | undefined) => ({
  ...nucleo,
  ...Object.fromEntries(Object.entries(ext ?? {}).map(([k, C]) => [k, async (): Promise<Modulo> => ({ default: C })])),
});
export const MODELOS = juntarModelos(NUCLEO, EXT.modelos);
// Modelo desconhecido (ex.: tema antigo) cai no texto simples.
const PADRAO = "texto/simples";
const carregados = new Map<string, ComponentType<PropsModelo>>();

/** 404 da API vira 404 da página; antes, um endereço que mudou leva ao novo. */
export async function semPagina(e: unknown, url: URL): Promise<never> {
  if (!(e instanceof ApiError) || e.status !== 404) throw e;
  const lang = langDoCaminho(url.pathname);
  const caminho = lang === "pt" ? url.pathname : url.pathname.slice(lang.length + 1);
  const { para } = await api<{ para: string | null }>(`/redirecionamento?de=${encodeURIComponent(caminho)}`).catch(() => ({ para: null }));
  if (para) throw redirect(comLang(lang, para) + url.search);
  throw new Response("", { status: 404 });
}

export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const url = new URL(request.url);
  const lang = langDoCaminho(url.pathname);
  const r = await api<{ pagina: Pagina; itens: Item[]; arquivos: Arquivos }>(`/paginas/${encodeURIComponent(params.pagina)}${qLang(lang)}`).catch((e) => semPagina(e, url));
  const chave = MODELOS[`${r.pagina.tipo}/${r.pagina.modelo}`] ? `${r.pagina.tipo}/${r.pagina.modelo}` : PADRAO;
  const cats = r.pagina.opcoes.categorias?.length ? `&tema=${r.pagina.opcoes.categorias.join(",")}` : "";
  const [mod, posts] = await Promise.all([
    MODELOS[chave]!(),
    r.pagina.tipo === "noticias" ? api<Lista>(`/posts?limit=20${cats}${qLang(lang, "&")}`) : undefined,
  ]);
  carregados.set(chave, mod.default);
  return { ...r, posts, chave };
}

export function meta({ loaderData, matches }: Route.MetaArgs): { title: string }[] {
  return [
  { title: loaderData ? tituloSite(loaderData.pagina.seo?.title || loaderData.pagina.title, matches) : "" },
];
}

export default function PaginaCriada({ loaderData }: Route.ComponentProps) {
  const Modelo = carregados.get(loaderData.chave)!;
  return <Modelo key={loaderData.pagina.id} pagina={loaderData.pagina} itens={loaderData.itens} posts={loaderData.posts} arquivos={loaderData.arquivos} />;
}
