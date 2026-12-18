import { useEffect, useState } from "react";
import { api, fmtData, type Item } from "../../api";
import { Confirmar, msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

// ---------- lixeira ----------
export type NaLixeira = { id: string; kind: "post" | "item" | "pagina"; title: string; secao: string | null; deleted_at: string };

export function Lixeira() {
  const { t, data } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<NaLixeira[] | null>(null);
  const carregar = () => api<NaLixeira[]>("/admin/trash").then(setLista);
  useEffect(() => void carregar(), []);
  if (!lista) return null;
  return (
    <>
      <Cabeca titulo={t.lixeira} />
      <p className="mb-5 text-terra/80">{t.lixeiraDica}</p>
      {lista.length === 0 ? (
        <p className="text-terra/80">{t.lixeiraVazia}</p>
      ) : (
        <ul className="divide-y divide-linha rounded-2xl shadow-[inset_0_0_0_1px_var(--color-linha)]">
          {lista.map((x) => {
            const dias = Math.max(0, 30 - Math.floor((Date.now() - new Date(x.deleted_at).getTime()) / 86_400_000));
            return (
              <li key={x.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{x.title}</span>
                  <span className="text-xs text-terra/75">
                    {x.kind === "post" ? t.materia : x.kind === "pagina" ? t.itemPagina : t.nomeSecao(x.secao ?? "")} · {t.excluidaEm(data(x.deleted_at, { dateStyle: "short" }))} · {t.someEm(dias)}
                  </span>
                </span>
                <span className="flex flex-wrap gap-2">
                  <button
                    className="btn !min-h-9 text-sm"
                    onClick={async () => {
                      try {
                        await api(`/admin/trash/${x.id}/restaurar`, { method: "POST" });
                        avisar(t.restaurado);
                        void carregar();
                      } catch (e) {
                        avisar(msgErro(e), { erro: true });
                      }
                    }}
                  >
                    {t.restaurar}
                  </button>
                  <Confirmar
                    onConfirm={async () => {
                      await api(`/admin/trash/${x.id}`, { method: "DELETE" });
                      avisar(t.excluidoSempre);
                      void carregar();
                    }}
                  >
                    {t.excluirSempre}
                  </Confirmar>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
