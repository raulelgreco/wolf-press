import { useEffect, useState } from "react";
import { api } from "../../api";
import { msgErro } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

type Consulta = { instalada: string; nova: { versao: string; data: string; notas: string } | null; erro?: string };

/** Ferramentas → Atualizações: versão instalada e, se houver, a nova (assinatura conferida pelo servidor). */
export function Atualizacoes() {
  const { t, data } = useT();
  const [c, setC] = useState<Consulta | null>(null);
  const [atualizando, setAtualizando] = useState(false);
  const [erroAtualizar, setErroAtualizar] = useState("");
  async function atualizar() {
    setAtualizando(true);
    setErroAtualizar("");
    try {
      await api("/admin/atualizacoes/aplicar", { method: "POST" });
      // O servidor religa na versão nova; espera um pouco e consulta de novo.
      setTimeout(() => location.reload(), 8000);
    } catch (e) {
      setErroAtualizar(msgErro(e));
      setAtualizando(false);
    }
  }
  const consultar = () => {
    setC(null);
    void api<Consulta>("/admin/atualizacoes").then(setC, () => setC({ instalada: "?", nova: null, erro: t.erroSalvar }));
  };
  useEffect(consultar, []);
  return (
    <>
      <Cabeca titulo={t.atualizacoes} />
      <div className="max-w-2xl space-y-5">
        {!c ? (
          <p className="text-terra/70">{t.consultandoVersoes}</p>
        ) : (
          <>
            <p>
              {t.versaoInstalada}: <strong>{c.instalada}</strong>
            </p>
            {c.nova ? (
              <section className="cartao-painel grid gap-3">
                <h2 className="font-semibold text-terra-escura">
                  {t.versaoNova}: {c.nova.versao} <span className="text-sm font-normal text-terra/70">({data(c.nova.data)})</span>
                </h2>
                <pre className="whitespace-pre-wrap font-[inherit] text-sm text-terra/80">{c.nova.notas}</pre>
                <p className="text-sm text-terra/70">{t.atualizarDica}</p>
                <button className="btn w-fit" disabled={atualizando} onClick={atualizar}>
                  {atualizando ? t.atualizandoAgora : t.atualizarAgora}
                </button>
                {erroAtualizar && <p className="text-sm text-[#b3402e]">{erroAtualizar}</p>}
              </section>
            ) : (
              !c.erro && <p role="status">{t.sistemaEmDia}</p>
            )}
            {c.erro && <p className="text-sm text-[#b3402e]">{c.erro}</p>}
            <button className="btn btn-ghost" onClick={consultar}>
              {t.consultarDeNovo}
            </button>
          </>
        )}
      </div>
    </>
  );
}
