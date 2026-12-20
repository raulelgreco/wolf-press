import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../api";
import { msgErro, useAviso } from "../../components/admin-ui";
import type { FonteInstalada } from "../../fontes";
import { useT } from "../idioma";

type ItemCatalogo = { id: string; familia: string; categoria: string };
const POR_VEZ = 40;

/**
 * Busca no catálogo de fontes do Google e instala a escolhida (o servidor copia os arquivos para o site).
 * As amostras passam pelo próprio site (/api/admin/fontes/previa): o navegador nunca fala com o Google.
 */
export function BuscarFonteGoogle({ onInstalada, onFechar }: { onInstalada: (f: FonteInstalada) => void; onFechar: () => void }) {
  const { t } = useT();
  const avisar = useAviso();
  const ref = useRef<HTMLDialogElement>(null);
  const [lista, setLista] = useState<ItemCatalogo[] | null>(null);
  const [erro, setErro] = useState("");
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(POR_VEZ);
  const [baixando, setBaixando] = useState("");
  useEffect(() => {
    ref.current?.showModal();
    api<ItemCatalogo[]>("/admin/fontes/catalogo").then(setLista, (e) => setErro(msgErro(e)));
  }, []);
  const q = busca.trim().toLowerCase();
  const achadas = useMemo(() => (lista ?? []).filter((f) => !q || f.familia.toLowerCase().includes(q)), [lista, q]);
  const visiveis = achadas.slice(0, limite);
  const nomeCategoria = (c: string) =>
    ({ serif: t.catSerifa, "sans-serif": t.catSemSerifa, display: t.catDestaque, handwriting: t.catManuscrita, monospace: t.catMonoespacada })[c] ?? c;

  async function escolher(f: ItemCatalogo) {
    setBaixando(f.id);
    try {
      const inst = await api<FonteInstalada>("/admin/fontes", { method: "POST", json: { id: f.id } });
      onInstalada(inst);
      avisar(t.fonteInstalada(inst.familia));
      ref.current?.close();
    } catch (e) {
      avisar(msgErro(e), { erro: true });
    } finally {
      setBaixando("");
    }
  }

  return (
    <dialog ref={ref} onClose={onFechar} className="m-auto w-[min(56rem,calc(100vw-2rem))] rounded-3xl bg-papel p-0 shadow-2xl backdrop:bg-terra-escura/50">
      <style>
        {visiveis.map((f) => `@font-face{font-family:"amostra-${f.id}";font-display:swap;src:url(/api/admin/fontes/previa/${f.id}) format("woff2")}`).join("")}
      </style>
      <div className="flex items-center justify-between gap-3 border-b border-linha p-5">
        <h2 className="text-xl font-semibold">{t.buscarGoogle}</h2>
        <button type="button" className="btn btn-ghost !min-h-9 text-sm" onClick={() => ref.current?.close()}>
          {t.fechar}
        </button>
      </div>
      <div className="p-5">
        <input
          className="campo mb-2 w-full max-w-sm"
          type="search"
          placeholder={t.buscarFonteDica}
          aria-label={t.buscarGoogle}
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setLimite(POR_VEZ);
          }}
        />
        <p className="mb-4 text-xs text-terra/75">{t.buscarFonteNota}</p>
        {erro ? (
          <p role="alert" className="text-sm text-terra-escura">{erro}</p>
        ) : !lista ? (
          <p className="text-sm text-terra/80">{t.carregando}</p>
        ) : achadas.length === 0 ? (
          <p className="text-sm text-terra/80">{t.nenhumaFonte}</p>
        ) : (
          <>
            <p className="mb-2 text-xs text-terra/75" aria-live="polite">{t.fontesAchadas(achadas.length)}</p>
            <ul className="grid max-h-[55dvh] gap-2 overflow-auto sm:grid-cols-2">
              {visiveis.map((f) => (
                <li key={f.id}>
                  <button
                    type="button"
                    disabled={!!baixando}
                    onClick={() => void escolher(f)}
                    className="grid w-full gap-0.5 rounded-xl bg-creme/60 px-4 py-3 text-left ring-mar hover:ring-2 focus-visible:ring-2 disabled:opacity-60"
                  >
                    <span className="truncate text-2xl text-terra-escura" style={{ fontFamily: `"amostra-${f.id}", system-ui` }}>
                      {f.familia}
                    </span>
                    <span className="text-xs text-terra/75">{baixando === f.id ? t.baixandoFonte : nomeCategoria(f.categoria)}</span>
                  </button>
                </li>
              ))}
            </ul>
            {achadas.length > limite && (
              <button type="button" className="btn btn-ghost mt-3" onClick={() => setLimite(limite + POR_VEZ)}>
                {t.mostrarMais}
              </button>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
