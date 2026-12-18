import { useRouteLoaderData } from "react-router";
import type { Post, SiteData } from "../api";
import { useT } from "../i18n";
import { nomesTema, type Categoria } from "../temas";

/** Pares de cores da paleta para a etiqueta de cada categoria (escolhidos no painel). */
export const COR_TEMA: Record<Categoria["cor"], string> = {
  terra: "bg-terra-escura text-lima",
  mar: "bg-mar-escuro text-papel",
  lima: "bg-lima text-terra-escura",
  creme: "bg-creme text-terra-escura",
};

/** Categorias da configuração, no site público. */
export const useCategorias = (): Categoria[] => useRouteLoaderData<SiteData>("routes/publico")?.config.categorias.lista ?? [];
export const corDaCategoria = (lista: Categoria[], chave: string | null | undefined) => COR_TEMA[lista.find((x) => x.chave === chave)?.cor ?? "creme"];

/** Etiqueta colorida da categoria (Filosofia, Tecnologia). */
export function EtiquetaTema({ cor, nome, className = "" }: { cor: string; nome: string; className?: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold uppercase tracking-[0.06em] ${cor} ${className}`}>
      {nome}
    </span>
  );
}

/** Assunto nas listas: etiqueta colorida do tema, depois o subtema e "|". */
export function Assunto({ p }: { p: Pick<Post, "tema" | "subtema"> }) {
  const { lang } = useT();
  const lista = useCategorias();
  const n = nomesTema(lista, p.tema, p.subtema, lang);
  if (!n || !p.tema) return null;
  return (
    <>
      <EtiquetaTema cor={corDaCategoria(lista, p.tema)} nome={n.tema} className="mr-2 align-[0.1em]" />
      {n.subtema && <span className="font-semibold">{n.subtema}</span>}
      <span aria-hidden className="mx-2 opacity-50">|</span>
    </>
  );
}
