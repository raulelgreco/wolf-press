import { useT } from "./idioma";

export const Cabeca = ({ titulo, children }: { titulo: string; children?: React.ReactNode }) => <CabecaT titulo={titulo}>{children}</CabecaT>;

function CabecaT({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  const { t } = useT();
  return (
  <div className="relative mb-6 flex flex-wrap items-end justify-between gap-3">
    <div>
      <p className="text-[0.7rem] font-bold uppercase tracking-[0.16em] text-mar-escuro">{t.painel}</p>
      <h1 className="mt-1 text-[2.1rem] font-bold leading-none tracking-[-0.03em] text-terra-escura [font-stretch:90%]">
        <span className="bg-[linear-gradient(transparent_62%,var(--color-lima-clara)_62%)] px-0.5">{titulo}</span>
      </h1>
    </div>
    {children}
  </div>
  );
}

export function Numero({ valor, rotulo, onClick }: { valor: number | string; rotulo: string; onClick?: () => void }) {
  const C = onClick ? "button" : "div";
  return (
    <C
      onClick={onClick}
      className={`relative min-w-0 overflow-hidden rounded-[1.4rem] bg-creme p-5 text-left shadow-[0_14px_30px_-24px_rgb(59_51_39/0.5)] before:absolute before:inset-x-5 before:top-0 before:h-1 before:rounded-b-full before:bg-lima ${onClick ? "transition-[transform,background-color] duration-150 hover:bg-lima-clara/60 active:scale-[0.98]" : ""}`}
    >
      <span className="block truncate text-3xl font-bold tracking-tight text-terra-escura tabular-nums">{valor}</span>
      <span className="mt-1 block text-sm leading-snug text-terra/80 [overflow-wrap:anywhere]">{rotulo}</span>
    </C>
  );
}
