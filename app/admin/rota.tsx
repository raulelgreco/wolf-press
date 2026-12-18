import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { hrefDe, lerRota, type Rota } from "./menu";

type Ctx = { rota: Rota; ir: (r: Rota) => void };
const RotaCtx = createContext<Ctx>({ rota: { tela: "painel" }, ir: () => {} });

/** A tela atual vem do # da URL: o botão Voltar funciona e o site pode abrir uma tela direto. */
export function RotaPainel({ children }: { children: ReactNode }) {
  const [rota, setRota] = useState<Rota>(() => (typeof location === "undefined" ? { tela: "painel" } : lerRota(location.hash)));
  useEffect(() => {
    const ouvir = () => {
      setRota(lerRota(location.hash));
      scrollTo(0, 0);
    };
    addEventListener("hashchange", ouvir);
    return () => removeEventListener("hashchange", ouvir);
  }, []);
  return <RotaCtx.Provider value={{ rota, ir: (r) => void (location.hash = hrefDe(r)) }}>{children}</RotaCtx.Provider>;
}

export const useRota = () => useContext(RotaCtx);
