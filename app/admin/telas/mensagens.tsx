import { useEffect, useState } from "react";
import { DICT } from "../../i18n";
import { api, type Message } from "../../api";
import { useT } from "../idioma";
import { Confirmar, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";

// ---------- mensagens do formulário ----------
export function Mensagens() {
  const { t, idioma, data } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<Message[]>([]);
  const carregar = () => api<Message[]>("/admin/messages").then(setLista);
  useEffect(() => void carregar(), []);
  return (
    <>
      <Cabeca titulo={t.mensagens} />
      {lista.length === 0 ? (
        <p className="text-terra/80">{t.nenhumaMensagem}</p>
      ) : (
        <ul className="grid gap-3">
          {lista.map((m) => (
            <li key={m.id} className={`cartao-painel ${m.read ? "" : "bg-creme"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">
                  {!m.read && <span className="mr-2 inline-block size-2 rounded-full bg-lima" aria-label={t.naoLida} />}
                  {m.name} <span className="text-sm font-normal text-terra/80">{m.email}</span>
                  <span className="ml-2 rounded-full bg-lima px-2.5 py-0.5 text-xs font-semibold text-terra-escura">{m.subject === "formulario" ? t.assuntoFormulario : (DICT[idioma].assuntos[m.subject as keyof typeof DICT.pt.assuntos] ?? m.subject)}</span>
                </p>
                <span className="text-sm text-terra/80">{data(m.created_at, { dateStyle: "short", timeStyle: "short" })}</span>
              </div>
              <p className="mt-3 whitespace-pre-wrap text-terra">{m.body}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a className="btn text-sm" href={`mailto:${m.email}`}>
                  {t.responderEmail}
                </a>
                {!m.read && (
                  <button
                    className="btn btn-ghost text-sm"
                    onClick={async () => {
                      await api(`/admin/messages/${m.id}`, { method: "PATCH" });
                      void carregar();
                    }}
                  >
                    {t.marcarLida}
                  </button>
                )}
                <Confirmar
                  onConfirm={async () => {
                    await api(`/admin/messages/${m.id}`, { method: "DELETE" });
                    avisar(t.mensagemExcluida);
                    void carregar();
                  }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
