import { useEffect, useState } from "react";
import { api } from "../../api";
import { useT } from "../idioma";
import { IDIOMAS, NOME_IDIOMA, type Idioma } from "../textos";
import { Cabeca } from "../ui";
import { Campo, msgErro, useAviso } from "../../components/admin-ui";

/** Seu perfil: idioma do painel, troca de senha e saída de todos os aparelhos. */
export function Perfil() {
  const { t, idioma, mudar } = useT();
  const [email, setEmail] = useState("");
  useEffect(() => void api<{ email?: string }>("/auth/me").then((r) => setEmail(r.email ?? "")), []);
  return (
    <div className="grid max-w-xl gap-6">
      <Cabeca titulo={t.seuPerfil} />
      <section className="cartao-painel grid gap-4">
        <Campo label={t.emailLogin} dica={t.emailLoginDica}>
          <input className="campo" readOnly value={email} />
        </Campo>
        <Campo label={t.idiomaDoPainel} dica={t.idiomaDoPainelDica}>
          <select className="campo" value={idioma} onChange={(e) => mudar(e.target.value as Idioma)}>
            {IDIOMAS.map((i) => (
              <option key={i} value={i}>
                {NOME_IDIOMA[i]}
              </option>
            ))}
          </select>
        </Campo>
      </section>
      <TrocarSenha />
      <section className="cartao-painel grid gap-3">
        <h2 className="font-semibold text-terra-escura">{t.sessoes}</h2>
        <p className="text-sm text-terra/80">{t.sairTodosDica}</p>
        <button
          className="btn btn-ghost w-fit"
          onClick={async () => {
            await api("/auth/logout-all", { method: "POST" }).catch(() => {});
            localStorage.removeItem("painel:logado");
            location.reload();
          }}
        >
          {t.sairTodos}
        </button>
      </section>
    </div>
  );
}

function TrocarSenha() {
  const { t } = useT();
  const avisar = useAviso();
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [salvando, setSalvando] = useState(false);
  return (
    <form
      className="cartao-painel grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setSalvando(true);
        try {
          await api("/admin/senha", { method: "PUT", body: JSON.stringify({ atual, nova }) });
          setAtual("");
          setNova("");
          avisar(t.senhaTrocada);
        } catch (err) {
          avisar(msgErro(err), { erro: true });
        } finally {
          setSalvando(false);
        }
      }}
    >
      <h2 className="font-semibold text-terra-escura">{t.trocarSenha}</h2>
      <p className="-mt-2 text-sm text-terra/80">{t.trocarSenhaDica}</p>
      <Campo label={t.senhaAtual}>
        <input className="campo" type="password" autoComplete="current-password" required value={atual} onChange={(e) => setAtual(e.target.value)} />
      </Campo>
      <Campo label={t.senhaNova}>
        <input className="campo" type="password" autoComplete="new-password" required minLength={12} value={nova} onChange={(e) => setNova(e.target.value)} />
      </Campo>
      <button className="btn w-fit" disabled={salvando}>
        {t.trocarSenha}
      </button>
    </form>
  );
}
