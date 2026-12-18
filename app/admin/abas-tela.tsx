import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useT } from "./idioma";
import type { TelaId } from "./menu";
import type { Textos } from "./textos";

// As abas "Opções de tela" e "Ajuda" no topo de cada tela, como no WordPress.
const OpcoesCtx = createContext<(n: ReactNode) => void>(() => {});

/** Uma tela usa isto para pôr as suas opções na aba "Opções de tela". */
export function useOpcoesTela(conteudo: ReactNode, deps: unknown[]) {
  const pôr = useContext(OpcoesCtx);
  useEffect(() => {
    pôr(conteudo);
    return () => pôr(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

const AJUDA: Record<TelaId, keyof Textos> = {
  painel: "ajudaPainel",
  materias: "ajudaMaterias",
  midia: "ajudaMidia",
  paginas: "ajudaPaginas",
  artigo: "ajudaItens",
  atuacao: "ajudaItens",
  palestra: "ajudaItens",
  projeto: "ajudaItens",
  mensagens: "ajudaMensagens",
  aparencia: "ajudaAparencia",
  ferramentas: "ajudaFerramentas",
  usuarios: "ajudaUsuarios",
  configuracoes: "ajudaConfiguracoes",
};

export function AbasTela({ tela, children }: { tela: TelaId; children: ReactNode }) {
  const { t } = useT();
  const [opcoes, setOpcoes] = useState<ReactNode>(null);
  const [aberta, setAberta] = useState<"" | "opcoes" | "ajuda">("");
  useEffect(() => setAberta(""), [tela]);
  const aba = (id: "opcoes" | "ajuda", rotulo: string) => (
    <button
      type="button"
      onClick={() => setAberta(aberta === id ? "" : id)}
      aria-expanded={aberta === id}
      className={`rounded-b-xl px-3 py-1.5 text-xs font-medium shadow-[inset_0_0_0_1px_var(--color-linha)] ${aberta === id ? "bg-papel text-terra-escura" : "bg-creme/70 text-terra/80 hover:text-terra-escura"}`}
    >
      {rotulo} {aberta === id ? "▴" : "▾"}
    </button>
  );
  return (
    <OpcoesCtx.Provider value={setOpcoes}>
      {aberta && (
        <div className="relative -mx-5 -mt-5 mb-4 border-b border-linha bg-papel px-5 py-5 text-sm md:-mx-10 md:-mt-10 md:px-10">
          {aberta === "ajuda" ? (
            <div className="grid max-w-3xl gap-2 text-terra/90">
              {(t[AJUDA[tela]] as string).split("\n\n").map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          ) : (
            opcoes
          )}
        </div>
      )}
      <div className={`relative z-[1] -mt-5 mb-4 flex justify-end gap-1.5 md:-mt-10 ${aberta ? "-mt-4 md:-mt-4" : ""}`}>
        {opcoes && aba("opcoes", t.opcoesTela)}
        {aba("ajuda", t.ajuda)}
      </div>
      {children}
    </OpcoesCtx.Provider>
  );
}
