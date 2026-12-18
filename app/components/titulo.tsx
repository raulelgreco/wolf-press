import type { ReactNode } from "react";
import { Mascote } from "./marca";

/**
 * Cabeçalho das páginas internas: título grande à esquerda, texto de apoio à direita (assimétrico).
 * Coreografia: o título (protagonista) sobe da máscara; o texto (apoio) chega 200ms depois;
 * a linha lima (decoração) se estende junto com o título.
 */
export function Titulo({ children, texto }: { children: string; texto?: ReactNode }) {
  return (
    <header className="container-site grid gap-6 pt-12 pb-12 sm:pt-20 sm:pb-16 lg:grid-cols-12 lg:items-end">
      <h1 className="text-[clamp(3rem,9vw,8rem)] font-bold leading-[0.9] tracking-[-0.04em] lg:col-span-8 [font-stretch:85%]">
        <span className="mascara">
          <span>{children}</span>
        </span>
      </h1>
      {texto && (
        <p className="surgir max-w-md text-lg text-terra text-pretty lg:col-span-4 lg:pb-3" style={{ ["--d" as string]: "200ms" }}>
          {texto}
        </p>
      )}
      <div aria-hidden className="linha-titulo h-1 w-full origin-left rounded-full bg-lima lg:col-span-12" />
    </header>
  );
}

/** Lista vazia: diz o que vai aparecer aqui. */
export function Vazio({ children }: { children: ReactNode }) {
  return (
    <div className="container-site">
      <div className="surgir flex flex-col items-center gap-4 rounded-3xl bg-creme/60 px-6 py-12 text-center text-terra sm:flex-row sm:text-left">
        <Mascote size={110} />
        <p className="max-w-md text-lg">{children}</p>
      </div>
    </div>
  );
}
