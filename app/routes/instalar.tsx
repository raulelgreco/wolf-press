import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "../api";
import { Campo, msgErro } from "../components/admin-ui";
import { LoboReporter, NOME_SISTEMA } from "../components/wolf-press";
import { IdiomaPainel, useT } from "../admin/idioma";
import { IDIOMAS, NOME_IDIOMA, type Idioma } from "../admin/textos";

/** Assistente de primeiro acesso: só existe enquanto o site não tem administrador (o servidor leva até aqui). */
type Tema = { id: string; nome: string; descricao: string; cores: Record<string, string> };
type Estado = { pendente: false } | { pendente: true; temCodigo: boolean; temas: Tema[] };

export const meta = () => [{ title: `${NOME_SISTEMA} — instalar` }, { name: "robots", content: "noindex" }];

export default function Instalar() {
  return (
    <IdiomaPainel>
      <Assistente />
    </IdiomaPainel>
  );
}

const OUTROS = ["en", "it", "es"] as const;
const AMOSTRA = ["papel", "terraEscura", "mar", "lima"];

function Assistente() {
  const { t, idioma, mudar } = useT();
  const [estado, setEstado] = useState<Estado | null>(null);
  const [passo, setPasso] = useState(0);
  const [d, setD] = useState({ codigo: "", nome: "", slogan: "", email: "", senha: "", idiomas: [] as string[], tema: null as string | null });
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pronto, setPronto] = useState(false);
  useEffect(() => void api<Estado>("/instalar").then(setEstado, () => setEstado({ pendente: false })), []);
  useEffect(() => {
    if (estado && !estado.pendente && !pronto) location.replace("/");
  }, [estado, pronto]);
  if (!estado?.pendente && !pronto) return null;

  const campo = (k: "codigo" | "nome" | "slogan" | "email" | "senha") => ({ value: d[k], onChange: (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }) });
  const passos: { titulo: string; dica?: string; corpo: ReactNode }[] = [
    {
      titulo: t.instalarTitulo,
      dica: t.instalarDica,
      corpo: (
        <>
          <Campo label={t.idiomaDoPainel}>
            <select className="campo" value={idioma} onChange={(e) => mudar(e.target.value as Idioma)}>
              {IDIOMAS.map((i) => (
                <option key={i} value={i}>
                  {NOME_IDIOMA[i]}
                </option>
              ))}
            </select>
          </Campo>
          {estado && estado.pendente && !estado.temCodigo ? (
            <p role="alert" className="text-sm text-[#b3402e]">
              {t.semCodigoInstalacao}
            </p>
          ) : (
            <Campo label={t.codigoInstalacao} dica={t.codigoInstalacaoDica}>
              <input className="campo" required autoComplete="off" spellCheck={false} {...campo("codigo")} />
            </Campo>
          )}
        </>
      ),
    },
    {
      titulo: t.nomeDoSite,
      corpo: (
        <>
          <Campo label={t.nomeDoSite}>
            <input className="campo" required maxLength={80} {...campo("nome")} />
          </Campo>
          <Campo label={t.sloganDoSite}>
            <input className="campo" maxLength={160} {...campo("slogan")} />
          </Campo>
        </>
      ),
    },
    {
      titulo: t.administrador,
      dica: t.administradorDica,
      corpo: (
        <>
          <Campo label={t.email}>
            <input className="campo" type="email" required autoComplete="username" maxLength={200} {...campo("email")} />
          </Campo>
          <Campo label={t.senha}>
            <input className="campo" type="password" required minLength={12} maxLength={200} autoComplete="new-password" {...campo("senha")} />
          </Campo>
        </>
      ),
    },
    {
      titulo: t.idiomasDoSiteTitulo,
      dica: t.idiomasDoSiteDica,
      corpo: (
        <fieldset className="grid gap-2">
          <label className="flex items-center gap-2 text-terra/70">
            <input type="checkbox" checked disabled /> {NOME_IDIOMA.pt}
          </label>
          {OUTROS.map((i) => (
            <label key={i} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={d.idiomas.includes(i)}
                onChange={(e) => setD({ ...d, idiomas: e.target.checked ? [...d.idiomas, i] : d.idiomas.filter((x) => x !== i) })}
              />
              {NOME_IDIOMA[i]}
            </label>
          ))}
        </fieldset>
      ),
    },
    {
      titulo: t.visualDoSite,
      dica: t.visualDoSiteDica,
      corpo: (
        <fieldset className="grid gap-2">
          {[{ id: null, nome: t.visualPadrao, descricao: "", cores: null as Record<string, string> | null }, ...(estado?.pendente ? estado.temas : [])].map((tema) => (
            <label key={tema.id ?? "padrao"} className="flex cursor-pointer items-center gap-3 rounded-xl p-2 ring-1 ring-linha has-[:checked]:ring-2 has-[:checked]:ring-mar">
              <input type="radio" name="tema" checked={d.tema === tema.id} onChange={() => setD({ ...d, tema: tema.id })} />
              {tema.cores && (
                <span aria-hidden className="flex">
                  {AMOSTRA.map((k) => (
                    <span key={k} className="-ml-1 size-5 rounded-full ring-2 ring-papel first:ml-0" style={{ background: tema.cores![k] }} />
                  ))}
                </span>
              )}
              <span className="grid">
                <span className="font-medium text-terra-escura">{tema.nome}</span>
                {tema.descricao && <span className="text-xs text-terra/70">{tema.descricao}</span>}
              </span>
            </label>
          ))}
        </fieldset>
      ),
    },
  ];
  const ultimo = passo === passos.length - 1;

  async function seguir(e: FormEvent) {
    e.preventDefault();
    setErro("");
    if (!ultimo) return setPasso(passo + 1);
    setEnviando(true);
    try {
      await api("/instalar", { method: "POST", json: d });
      setPronto(true);
    } catch (err) {
      setErro(msgErro(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-creme p-6">
      <form onSubmit={seguir} className="grid w-full max-w-md gap-4 rounded-[2rem] bg-papel p-8 shadow-[0_30px_60px_-25px_rgb(59_51_39/0.35)] sm:p-10">
        <span className="flex items-center gap-3">
          <LoboReporter size={48} />
          <span className="text-xl font-bold text-terra-escura">{NOME_SISTEMA}</span>
        </span>
        {pronto ? (
          <>
            <p role="status" className="text-terra-escura">
              {t.instalacaoPronta}
            </p>
            <a className="btn w-fit" href="/admin">
              {t.irParaPainel}
            </a>
          </>
        ) : (
          <>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-terra/60">
              {passo + 1} / {passos.length}
            </p>
            <h1 className="text-2xl font-bold text-terra-escura">{passos[passo]!.titulo}</h1>
            {passos[passo]!.dica && <p className="-mt-2 text-sm text-terra/75">{passos[passo]!.dica}</p>}
            {passos[passo]!.corpo}
            {erro && (
              <p role="alert" className="text-sm text-[#b3402e]">
                {erro}
              </p>
            )}
            <div className="flex justify-between gap-2">
              {passo > 0 ? (
                <button type="button" className="btn btn-ghost" onClick={() => setPasso(passo - 1)}>
                  {t.voltar}
                </button>
              ) : (
                <span />
              )}
              <button className="btn" disabled={enviando || (passo === 0 && !!estado?.pendente && !estado.temCodigo)}>
                {ultimo ? (enviando ? t.instalando : t.concluirInstalacao) : t.avancar}
              </button>
            </div>
          </>
        )}
      </form>
    </main>
  );
}
