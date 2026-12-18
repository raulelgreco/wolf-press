import { useEffect, useState } from "react";
import { api, type Config } from "../../api";
import { Campo, msgErro, useAviso } from "../../components/admin-ui";
import { Cabeca } from "../ui";
import { useT } from "../idioma";

type Servidor = { smtpHost: string; smtpUser: string; avisoPara: string; temSenha: boolean };

/** Configurações → E-mail: servidor que envia e endereço que recebe os avisos do formulário de contato. */
export function EmailTela() {
  const { t } = useT();
  const avisar = useAviso();
  const [f, setF] = useState<Config["email"] | null>(null);
  const [srv, setSrv] = useState<Servidor | null>(null);
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [salvando, setSalvando] = useState(false);
  useEffect(() => {
    void api<Config>("/admin/config").then((c) => setF(c.email));
    void api<Servidor>("/admin/email-servidor").then(setSrv, () => {});
  }, []);
  if (!f) return null;
  const set = (k: keyof Config["email"], v: string) => setF({ ...f, [k]: v.trim() });

  async function salvar() {
    setSalvando(true);
    setCampos({});
    try {
      await api("/admin/config/email", { method: "PUT", json: f });
      avisar(t.emailSalvo);
    } catch (e) {
      avisar(msgErro(e), { erro: true });
      if (e instanceof Error && "campos" in e) setCampos((e as { campos: Record<string, string> }).campos);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="grid max-w-xl gap-6">
      <Cabeca titulo={t.emailTitulo} />
      <section className="cartao-painel grid gap-4">
        <p className="text-sm text-terra/80">{t.emailIntro}</p>
        <Campo label={t.emailServidor} erro={campos.smtpHost}>
          <input className="campo" placeholder={srv?.smtpHost} value={f.smtpHost} onChange={(e) => set("smtpHost", e.target.value)} />
        </Campo>
        <Campo label={t.emailUsuario} dica={t.emailUsuarioDica} erro={campos.smtpUser}>
          <input className="campo" placeholder={srv?.smtpUser} value={f.smtpUser} onChange={(e) => set("smtpUser", e.target.value)} />
        </Campo>
        <Campo label={t.emailAvisoPara} erro={campos.avisoPara}>
          <input className="campo" type="email" placeholder={srv?.avisoPara} value={f.avisoPara} onChange={(e) => set("avisoPara", e.target.value)} />
        </Campo>
        <p className="text-sm text-terra/75">{t.emailVazioDica}</p>
        {srv && f.smtpHost && f.smtpHost !== srv.smtpHost && <p className="text-sm font-semibold text-[#b3402e]">{t.emailOutroServidor}</p>}
        <p className="rounded-xl bg-creme/70 px-4 py-3 text-sm text-terra">
          {t.emailSenhaDica}
          {srv && !srv.temSenha && <strong className="mt-1 block font-semibold text-[#b3402e]">{t.emailSemSenha}</strong>}
        </p>
      </section>
      <button className="btn w-fit" disabled={salvando} onClick={() => void salvar()}>
        {salvando ? t.salvando : t.salvar}
      </button>
    </div>
  );
}
