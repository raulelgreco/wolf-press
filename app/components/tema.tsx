import type { Post } from "../api";
import { useT } from "../i18n";
import { nomesTema } from "../temas";

/** Cor de cada tema (a mesma em todo o site). */
export const COR_TEMA: Record<string, string> = {
  filosofia: "bg-terra-escura text-lima",
  tecnologia: "bg-mar-escuro text-papel",
};

/** Etiqueta colorida do tema (Filosofia, Tecnologia). */
export function EtiquetaTema({ tema, nome, className = "" }: { tema: string; nome: string; className?: string }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-[0.72rem] font-bold uppercase tracking-[0.06em] ${COR_TEMA[tema] ?? "bg-creme text-terra-escura"} ${className}`}>
      {nome}
    </span>
  );
}

/** Assunto nas listas: etiqueta colorida do tema, depois o subtema e "|". */
export function Assunto({ p }: { p: Pick<Post, "tema" | "subtema"> }) {
  const { lang } = useT();
  const n = nomesTema(p.tema, p.subtema, lang);
  if (!n || !p.tema) return null;
  return (
    <>
      <EtiquetaTema tema={p.tema} nome={n.tema} className="mr-2 align-[0.1em]" />
      {n.subtema && <span className="font-semibold">{n.subtema}</span>}
      <span aria-hidden className="mx-2 opacity-50">|</span>
    </>
  );
}
