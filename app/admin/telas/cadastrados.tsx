import { useEffect, useState } from "react";
import { api, fmtData } from "../../api";
import { TITULACAO } from "../../components/perfil-autor";
import { msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

type Cadastro = { id: string; nome: string; email: string; papel: string; confirmado: number; google: number; created_at: string; textos: number; telefone: string; instituicao: string; titulacao: string; orcid: string; lattes: string };
const PAPEIS = [
  ["admin", "papelAdmin"],
  ["editor", "papelEditor"],
  ["organizador", "papelOrganizador"],
  ["autor", "papelAutor"],
] as const;

/** Usuários → Cadastrados: quem se cadastrou no site e o nível de cada um (admin > editor > organizador > autor). */
export function Cadastrados() {
  const { t } = useT();
  const avisar = useAviso();
  const [lista, setLista] = useState<Cadastro[] | null>(null);
  useEffect(() => void api<Cadastro[]>("/admin/contas").then(setLista), []);
  if (!lista) return null;

  const mudar = (id: string, papel: string) =>
    api(`/admin/contas/${id}`, { method: "PUT", json: { papel } }).then(
      () => (avisar(t.nivelSalvo), setLista(lista.map((x) => (x.id === id ? { ...x, papel } : x)))),
      (e) => avisar(msgErro(e), { erro: true }),
    );

  return (
    <div className="grid max-w-4xl gap-6">
      <Cabeca titulo={t.cadastrados} />
      <p className="whitespace-pre-line text-sm text-terra">{t.ajudaCadastrados}</p>
      {lista.length === 0 ? (
        <p className="text-terra">{t.nenhumCadastro}</p>
      ) : (
        <ul className="cartao-painel !p-0 divide-y divide-linha">
          {lista.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span className="grid min-w-0 gap-0.5">
                <span className="truncate font-semibold text-terra-escura">{k.nome || k.email}</span>
                <span className="truncate text-sm text-terra">
                  {k.email}
                  {k.google ? " · Google" : ""} · {fmtData(k.created_at, { day: "numeric", month: "short", year: "numeric" })} · {k.textos} {t.textosEnviados}
                  {!k.confirmado && <em> · {t.semConfirmar}</em>}
                </span>
                {(k.instituicao || k.telefone) && (
                  <span className="truncate text-sm text-terra/80">
                    {[TITULACAO[k.titulacao], k.instituicao, k.telefone].filter(Boolean).join(" · ")}
                    {k.orcid && <> · <a className="link" href={`https://orcid.org/${k.orcid}`} target="_blank" rel="noreferrer">ORCID</a></>}
                    {k.lattes && <> · <a className="link" href={k.lattes} target="_blank" rel="noreferrer">Lattes</a></>}
                  </span>
                )}
              </span>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-terra/80">{t.nivel}</span>
                <select className="campo !w-auto !py-1.5" value={k.papel} onChange={(e) => void mudar(k.id, e.target.value)}>
                  {PAPEIS.map(([v, r]) => (
                    <option key={v} value={v}>
                      {t[r]}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
