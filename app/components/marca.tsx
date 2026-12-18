import { useState } from "react";
import { Emblema, ImagemMidia, useAparencia } from "./identidade";

export { Mascote } from "./identidade";

/**
 * Logotipo: emblema + símbolo + nome (Aparência → Personalizar), ou a imagem de logotipo enviada.
 * grande: versão de apresentação (cartão do autor); claro: sobre fundo escuro (rodapé).
 */
export function Logo({ name, tagline, grande = false, claro = false }: { name: string; tagline?: string; grande?: boolean; claro?: boolean }) {
  const a = useAparencia();
  const [semImagem, setSemImagem] = useState(false);
  if (a.logo.imagem && !semImagem)
    return (
      <span className="logo flex items-center">
        <ImagemMidia id={a.logo.imagem} alt={name} className={`w-auto ${grande ? "h-20 sm:h-[5.5rem]" : "h-14 sm:h-[4.5rem]"}`} onFalha={() => setSemImagem(true)} />
      </span>
    );
  return (
    <span className={`logo flex items-center ${grande ? "gap-4" : "gap-3 sm:gap-4"}`}>
      <Emblema size={grande ? 88 : 72} className={`logo-lobo shrink-0 ${grande ? "size-20 sm:size-[5.5rem]" : "size-14 sm:size-[4.5rem]"}`} />
      <span className="grid leading-tight">
        <span className={`flex items-baseline gap-1.5 ${claro ? "text-papel" : "text-terra-escura"}`}>
          {a.logo.simbolo && (
            <span aria-hidden className={`font-[family-name:var(--font-lambda)] font-bold leading-none ${claro ? "text-lima" : "text-mar"} ${grande ? "text-[2.1rem] sm:text-[2.5rem]" : "text-[1.6rem] sm:text-[2rem]"}`}>
              {a.logo.simbolo}
            </span>
          )}
          <span className={`font-[family-name:var(--font-marca)] font-bold leading-none tracking-[0.01em] ${grande ? "text-[2.4rem] sm:text-[2.9rem]" : "text-[1.75rem] sm:text-[2.35rem]"}`}>
            {name}
          </span>
        </span>
        {tagline && <span className={`mt-1 hidden text-[0.9rem] sm:block ${claro ? "text-creme/80" : "text-terra/80"}`}>{tagline}</span>}
      </span>
    </span>
  );
}
