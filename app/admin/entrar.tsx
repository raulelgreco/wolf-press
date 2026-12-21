import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";
import { Campo, msgErro, useDadosSite } from "../components/admin-ui";
import { useT } from "./idioma";
import { LoboReporter, NOME_SISTEMA } from "../components/wolf-press";
import { Mascote, useMarcaPainel } from "../components/identidade";
import { Logo } from "../components/marca";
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
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[1.1fr_1fr] lg:grid-rows-1">
      {/* Lado da marca: Wolf Press, o lobo repórter, e o nome do site que se está administrando. */}
      <section
        aria-hidden
        className="relative flex flex-col justify-between gap-10 overflow-hidden bg-terra-escura p-8 text-papel sm:p-12"
        style={{ backgroundImage: "linear-gradient(160deg, rgb(255 255 255 / 0.06), transparent 45%)" }}
      >
        <span className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-mar/40 blur-2xl" />
        <span className="pointer-events-none absolute -bottom-32 -left-20 size-80 rounded-full bg-lima/25 blur-3xl" />
        <div className="surgir relative">
          {marca === "site" ? (
            <Logo name={site.nome} tagline={site.slogan} grande claro />
          ) : marca === "sistema" ? (
            <span className="flex items-center gap-4">
              <LoboReporter size={72} />
              <span className="grid leading-tight">
                <span className="text-[2.2rem] font-bold tracking-[-0.02em] [font-stretch:88%]">{NOME_SISTEMA}</span>
                {site.nome && <span className="text-creme/80">{site.nome}</span>}
              </span>
            </span>
          ) : null}
        </div>
        <div className="relative hidden lg:block">
          <p className="surgir max-w-md text-[2.6rem] font-bold leading-[1.02] tracking-[-0.03em] [font-stretch:88%]" style={{ ["--d" as string]: "80ms" }}>
            {t.loginFrase1}
            <span className="text-lima">{t.loginFraseDestaque}</span>
            {t.loginFrase2}
          </p>
          <p className="surgir mt-4 max-w-sm font-[family-name:var(--font-texto)] text-lg text-creme/80" style={{ ["--d" as string]: "140ms" }}>
            {t.loginBoasVindas(site.nome)}
          </p>
        </div>
        <div className="relative hidden items-end justify-between lg:flex">
          <span className="flex gap-2">
            <span className="size-3 rounded-full bg-lima" />
            <span className="size-3 rounded-full bg-mar" />
            <span className="size-3 rounded-full bg-creme" />
          </span>
          {marca === "site" ? (
            <Mascote pose="acena" size={190} className="surgir -mb-12 drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)]" />
          ) : marca === "sistema" ? (
            <LoboReporter size={190} vivo className="surgir -mb-4 drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)]" />
          ) : null}
        </div>
      </section>

      {/* Lado do formulário. */}
      <section className="relative grid place-items-center overflow-hidden p-6 sm:p-12">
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
        <span aria-hidden className="pointer-events-none absolute right-10 top-10 size-24 rounded-full border-[10px] border-lima-clara/70" />
        <span aria-hidden className="pointer-events-none absolute bottom-12 left-8 size-14 rotate-12 rounded-2xl bg-creme" />
        <form
          onSubmit={entrar}
          className="surgir relative grid w-full max-w-sm gap-4 rounded-[2rem] bg-papel p-8 shadow-[0_30px_60px_-25px_rgb(59_51_39/0.35),inset_0_0_0_1px_var(--color-linha)] sm:p-10"
          style={{ ["--d" as string]: "120ms" }}
        >
          <span aria-hidden className="absolute -top-3 left-8 rounded-full bg-lima px-3 py-1 text-xs font-bold uppercase tracking-[0.12em] text-terra-escura">
            {t.painel}
          </span>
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
      </section>
    </main>
  );
}
