/**
 * Marca do sistema: Wolf Press, o lobo repórter em gravura colorida (desenho do dono, colorido em 17/12/2026;
 * original em Desktop/PROJETOS/Wolf-Press/identidade-visual). Aparece só no painel, no login e na barra de
 * administração — nunca no site do cliente.
 */
export const NOME_SISTEMA = "Wolf Press";

/** O lobo repórter. `vivo`: "respira" de leve (só no login; parado para quem pediu menos movimento). */
export function LoboReporter({ size = 46, vivo = false, className = "" }: { size?: number; vivo?: boolean; className?: string }) {
  return (
    <img
      src={size > 96 ? "/wolf-press-512.webp" : "/wolf-press-192.webp"}
      alt=""
      width={size}
      height={size}
      decoding="async"
      className={`${vivo ? "wolf-respira" : ""} ${className}`}
    />
  );
}
