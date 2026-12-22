import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { IDIOMAS, LOCALE, TEXTOS, idiomaInicial, type Idioma, type Textos } from "./textos";

// Limite conhecido: escolha guardada por navegador, não por pessoa; passa para a tabela de usuários na leva 4.
const CHAVE = "painel:idioma";

type Ctx = { t: Textos; idioma: Idioma; mudar: (i: Idioma) => void; data: (iso: string, o?: Intl.DateTimeFormatOptions) => string; numero: (n: number) => string };
const IdiomaCtx = createContext<Ctx | null>(null);

// Para funções fora de componentes (ex.: msgErro): os textos do idioma escolhido agora.
let atuais: Textos = TEXTOS.pt;
export const textosAtuais = () => atuais;

const lerSalvo = () => {
  try {
    return localStorage.getItem(CHAVE);
  } catch {
    return null;
  }
};

export function IdiomaPainel({ children }: { children: ReactNode }) {
  const [idioma, setIdioma] = useState<Idioma>(() => (typeof navigator === "undefined" ? "pt" : idiomaInicial(lerSalvo(), navigator.languages ?? [])));
  useEffect(() => {
    const antes = document.documentElement.lang;
    document.documentElement.lang = LOCALE[idioma];
    return () => void (document.documentElement.lang = antes);
  }, [idioma]);
  const valor = useMemo<Ctx>(() => {
    const locale = LOCALE[idioma];
    atuais = TEXTOS[idioma];
    return {
      t: TEXTOS[idioma],
      idioma,
      mudar: (i) => {
        if (!IDIOMAS.includes(i)) return;
        try {
          localStorage.setItem(CHAVE, i);
        } catch {}
        setIdioma(i);
      },
      data: (iso, o = { dateStyle: "medium" }) => new Date(iso).toLocaleString(locale, o),
      numero: (n) => n.toLocaleString(locale),
    };
  }, [idioma]);
  return <IdiomaCtx.Provider value={valor}>{children}</IdiomaCtx.Provider>;
}

export function useT() {
  const c = useContext(IdiomaCtx);
  if (!c) throw new Error("useT fora de <IdiomaPainel>");
  return c;
}
