import { useState } from "react";
import { mediaUrl, type PropsModelo } from "../api";
import { useT } from "../i18n";
import { Markdown } from "../markdown";
import { Titulo, Vazio } from "../components/titulo";

export const tamanho = (b: number) => (b > 1_000_000 ? `${(b / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1000))} KB`);
const extensao = (nome: string) => (nome.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? "").toUpperCase();
const sem = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Repositório de materiais: lista de arquivos para baixar, com filtro por categoria/disciplina e busca no título. */
export default function Repositorio({ pagina, itens, arquivos = {} }: PropsModelo) {
  const { t } = useT();
  const [cat, setCat] = useState("");
  const [busca, setBusca] = useState("");
  const categorias = [...new Set(itens.map((i) => i.extra.categoria).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b));
  const q = sem(busca.trim());
  const visiveis = itens.filter((i) => (!cat || i.extra.categoria === cat) && (!q || sem(`${i.title} ${i.subtitle}`).includes(q)));
  return (
    <>
      <Titulo texto={pagina.lead || undefined}>{pagina.title}</Titulo>
      {itens.length === 0 ? (
        <Vazio>{t.semItens}</Vazio>
      ) : (
        <div className="container-site grid gap-6 pb-16">
          <div className="flex flex-wrap items-center gap-3">
            <input type="search" className="h-11 w-full max-w-sm rounded-full bg-white px-5 shadow-[inset_0_0_0_1px_var(--color-linha)]" placeholder={t.buscarNaLista} aria-label={t.buscarNaLista} value={busca} onChange={(e) => setBusca(e.target.value)} />
            {categorias.length > 1 && (
              <div role="group" aria-label={t.filtrarCategoria} className="flex flex-wrap gap-2">
                {["", ...categorias].map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={cat === c}
                    onClick={() => setCat(c)}
                    className={`rounded-full px-4 py-2 text-sm font-semibold ${cat === c ? "bg-terra-escura text-papel" : "bg-creme text-terra-escura hover:bg-lima/50"}`}
                  >
                    {c || t.todasCategorias}
                  </button>
                ))}
              </div>
            )}
          </div>
          {visiveis.length === 0 ? (
            <p className="text-terra">{t.nadaEncontrado}</p>
          ) : (
            <ul className="divide-y divide-linha border-y border-linha">
              {visiveis.map((it) => {
                const a = it.extra.arquivo ? arquivos[it.extra.arquivo] : undefined;
                return (
                  <li key={it.id} className="grid gap-3 py-5 sm:grid-cols-[4rem_1fr_auto] sm:items-center">
                    <span aria-hidden className="grid size-14 place-items-center rounded-xl bg-creme text-xs font-bold tracking-wider text-mar-escuro">
                      {a ? extensao(a.name) || "?" : "—"}
                    </span>
                    <div className="grid gap-1">
                      <p className="text-lg font-semibold text-terra-escura">{it.title}</p>
                      <p className="text-sm text-terra/85">{[it.extra.categoria, it.subtitle, it.date, a && tamanho(a.bytes)].filter(Boolean).join(" · ")}</p>
                      {it.body && <Markdown source={it.body} className="prosa text-[0.95rem]" />}
                    </div>
                    {a && it.extra.arquivo && (
                      <a href={mediaUrl(it.extra.arquivo)} download={a.name} className="btn btn-lima w-fit">
                        {t.baixar}
                        <span className="sr-only">: {it.title}</span>
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
