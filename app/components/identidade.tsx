/** Emblema, mascote e logotipo do site conforme Aparência → Personalizar. */
import { createContext, useContext, useState, type CSSProperties } from "react";
import { useRouteLoaderData } from "react-router";
import { mediaUrl, type SiteData } from "../api";
import { CONFIG_PADRAO } from "../config-padrao";
import { EXT } from "../extensoes";

type Aparencia = SiteData["config"]["aparencia"];
/** No painel não há o carregador do site: o painel entrega a aparência por aqui (null enquanto carrega). */
export const AparenciaContexto = createContext<Aparencia | null>(null);

function useAparenciaOuNada(): Aparencia | null {
  const d = useRouteLoaderData("routes/publico") as SiteData | undefined;
  const doPainel = useContext(AparenciaContexto);
  return d?.config?.aparencia ?? doPainel;
}
export const useAparencia = () => useAparenciaOuNada() ?? CONFIG_PADRAO.aparencia;
/** Marca do painel, login e barra: "sistema" (Wolf Press), "site" (a do site) ou null enquanto carrega. */
export const useMarcaPainel = () => {
  const a = useAparenciaOuNada();
  return a ? (a.painel ?? "sistema") : null;
};

/** Imagem da Mídia que some (em vez de aparecer quebrada) se tiver sido apagada. */
export function ImagemMidia({ id, alt, className, style, onFalha }: { id: string; alt: string; className?: string; style?: CSSProperties; onFalha?: () => void }) {
  const [erro, setErro] = useState(false);
  if (erro) return null;
  return (
    <img
      src={mediaUrl(id)}
      alt={alt}
      className={className}
      style={style}
      onError={() => {
        setErro(true);
        onFalha?.();
      }}
    />
  );
}

export function Emblema({ size = 72, className = "" }: { size?: number; className?: string }) {
  const a = useAparencia();
  if (a.emblema === "nenhum") return null;
  if (a.emblema === "lobo") return EXT.Lobo ? <EXT.Lobo emblema size={size} className={className} /> : null;
  return <ImagemMidia id={a.emblema} alt="" className={`object-contain ${className}`} style={{ width: size, height: size }} />;
}

export function Mascote({ size = 140, pose = "sentado", className = "" }: { size?: number; pose?: "sentado" | "acena" | "compasso"; className?: string }) {
  const a = useAparencia();
  if (a.mascote === "nenhum") return null;
  if (a.mascote === "lobo") return EXT.LoboInteiro ? <EXT.LoboInteiro size={size} pose={pose} className={className} /> : null;
  return <ImagemMidia id={a.mascote} alt="" className={`object-contain ${className}`} style={{ width: size, height: (size * 200) / 160 }} />;
}
