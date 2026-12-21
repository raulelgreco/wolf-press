import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { Campo, msgErro, useDadosSite } from "../components/admin-ui";
import { useT } from "./idioma";
import { useMarcaPainel } from "../components/identidade";
import { CARTAO_ENTRADA, Etiqueta, TelaEntrada } from "../components/tela-entrada";
import { IDIOMAS, NOME_IDIOMA, type Idioma } from "./textos";

export function Entrar({ onOk }: { onOk: () => void }) {
  const { t, idioma, mudar } = useT();
  const site = useDadosSite();
  const marca = useMarcaPainel();
  const [erro, setErro] = useState("");
  // Editor e admin cadastrados no site entram pela conta deles (Google ou e-mail e senha).
  const [contas, setContas] = useState(false);
  useEffect(() => void api<{ ativo: boolean }>("/conta/estado").then((r) => setContas(r.ativo)).catch(() => {}), []);
  const [enviando, setEnviando] = useState(false);
  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      await api("/auth/login", { method: "POST", json: Object.fromEntries(new FormData(e.currentTarget)) });
      onOk();
    } catch (err) {
      setErro(msgErro(err));
    } finally {
      setEnviando(false);
    }
  }
  return (
    <TelaEntrada
      marca={marca}
      site={site}
      frase={[t.loginFrase1, t.loginFraseDestaque, t.loginFrase2]}
      boasVindas={t.loginBoasVindas(site.nome)}
      canto={
        <select
          aria-label={t.idiomaDoPainel}
          className="absolute right-4 top-4 rounded-lg bg-transparent px-2 py-1 text-sm text-terra/80 hover:text-terra-escura"
          value={idioma}
          onChange={(e) => mudar(e.target.value as Idioma)}
        >
          {IDIOMAS.map((i) => (
            <option key={i} value={i}>
              {NOME_IDIOMA[i]}
            </option>
          ))}
        </select>
      }
    >
        <form
          onSubmit={entrar}
          className={`${CARTAO_ENTRADA} max-w-sm`}
          style={{ ["--d" as string]: "120ms" }}
        >
          <Etiqueta>{t.painel}</Etiqueta>
          <h1 className="text-3xl font-bold tracking-[-0.02em] text-terra-escura">{t.entrar}</h1>
          <p className="-mt-2 text-sm text-terra/75">{t.loginDica}</p>
        <Campo label={t.email}>
          <input name="email" type="email" autoComplete="username" required className="campo" />
        </Campo>
        <Campo label={t.senha}>
          <input name="password" type="password" autoComplete="current-password" required className="campo" />
        </Campo>
        {erro && (
          <p role="alert" className="text-sm text-[#b3402e]">
            {erro}
          </p>
        )}
        <button className="btn mt-2 py-3 text-base" disabled={enviando}>
          {enviando ? t.entrando : t.entrar}
        </button>
        {contas && (
          <a href="/conta/entrar?destino=/admin" className="link justify-self-center text-sm">
            {t.entrarComConta}
          </a>
        )}
        <a href="/" className="link justify-self-center text-sm text-terra/75">
          {t.voltarSite}
        </a>
      </form>
    </TelaEntrada>
  );
}
