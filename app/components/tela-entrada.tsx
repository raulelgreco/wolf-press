// Tela de entrada em duas metades: a marca à esquerda (fundo escuro) e o cartão à direita. Painel e conta do site usam.
import type { ReactNode } from "react";
import { LoboReporter, NOME_SISTEMA } from "./wolf-press";
import { Mascote } from "./identidade";
import { Logo } from "./marca";

/** Classe do cartão branco à direita (com a etiqueta no alto, ver Etiqueta). */
export const CARTAO_ENTRADA = "surgir relative grid w-full gap-4 rounded-[2rem] bg-papel p-8 shadow-[0_30px_60px_-25px_rgb(59_51_39/0.35),inset_0_0_0_1px_var(--color-linha)] sm:p-10";
export const Etiqueta = ({ children }: { children: ReactNode }) => (
  <span aria-hidden className="absolute -top-3 left-8 rounded-full bg-lima px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-terra-escura">
    {children}
  </span>
);

export function TelaEntrada(props: {
  marca: "site" | "sistema" | null;
  site: { nome: string; slogan: string };
  frase: [string, string, string];
  boasVindas: string;
  canto?: ReactNode;
  children: ReactNode;
}) {
  const { marca, site, frase, boasVindas, canto, children } = props;
  return (
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      <section
        aria-hidden
        className="relative flex flex-col justify-between gap-10 overflow-hidden bg-terra-escura p-8 text-papel sm:p-12 lg:sticky lg:top-0 lg:h-dvh"
        style={{ backgroundImage: "linear-gradient(160deg, rgb(255 255 255 / 0.06), transparent 45%)" }}
      >
        <span className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-mar/40 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-lima/25 blur-3xl" />
        <div className="surgir relative">
          {marca === "site" ? (
            <Logo name={site.nome} tagline={site.slogan} grande claro />
          ) : marca === "sistema" ? (
            <span className="flex items-center gap-4">
              <LoboReporter size={72} />
              <span className="grid leading-tight">
                <span className="text-[2.2rem] font-bold tracking-[-0.02em] [font-stretch:88%]">{NOME_SISTEMA}</span>
                {site.nome && <span className="text-creme/80">{site.nome}</span>}
              </span>
            </span>
          ) : null}
        </div>
        <div className="relative hidden lg:block">
          <p className="surgir max-w-md text-[2.6rem] font-bold leading-[1.02] tracking-[-0.03em] [font-stretch:88%]" style={{ ["--d" as string]: "80ms" }}>
            {frase[0]}
            <span className="text-lima">{frase[1]}</span>
            {frase[2]}
          </p>
          <p className="surgir mt-4 max-w-sm font-[family-name:var(--font-texto)] text-lg text-creme/80" style={{ ["--d" as string]: "140ms" }}>
            {boasVindas}
          </p>
        </div>
        <div className="relative hidden items-end justify-between lg:flex">
          <span className="flex gap-2">
            <span className="size-3 rounded-full bg-lima" />
            <span className="size-3 rounded-full bg-mar" />
            <span className="size-3 rounded-full bg-creme" />
          </span>
          {marca === "site" ? (
            <Mascote pose="acena" size={190} className="surgir -mb-12 drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)]" />
          ) : marca === "sistema" ? (
            <LoboReporter size={190} vivo className="surgir -mb-4 drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)]" />
          ) : null}
        </div>
      </section>

      <section className="relative grid place-items-center overflow-hidden p-6 sm:p-12">
        {canto}
        <span aria-hidden className="pointer-events-none absolute right-10 top-10 size-24 rounded-full border-[10px] border-lima-clara/70" />
        <span aria-hidden className="pointer-events-none absolute bottom-12 left-8 size-14 rotate-12 rounded-2xl bg-creme" />
        {children}
      </section>
    </main>
  );
}
