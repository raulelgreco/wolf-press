// Área do autor (chamadas para publicação): /conta/entrar (Google ou e-mail e senha; cadastro e "esqueci a senha") e /conta (minha área).
// shortcut: textos só em português; traduzir quando alguma editora abrir chamadas em outro idioma.
import { useState, type FormEvent } from "react";
import { Link, redirect, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/conta";
import { api, ApiError, fmtData, tituloSite } from "../api";

type Estado = { ativo: boolean; google: boolean; conta: { id: string; email: string; nome: string; papel: string } | null };
type MeuTexto = { id: string; titulo: string; situacao: string; enviado: string; chamada: string };
type Organizo = { id: string; titulo: string; prazo: string; submissoes: { id: string; titulo: string; situacao: string; enviado: string; autor: string; email: string; pagamento: string | null; noLivro: boolean }[] };
export const SITUACAO: Record<string, string> = {
  enviado: "Aguardando avaliação",
  recusado: "Recusado",
  aprovado_modificacoes: "Aprovado com modificações",
  aprovado: "Aprovado",
};

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  const url = new URL(request.url);
  const entrar = url.pathname.endsWith("/entrar");
  const token = url.searchParams.get("t");
  if (entrar && token) {
    // O link do e-mail: troca pelo acesso e segue para onde a pessoa ia.
    try {
      const r = await api<{ destino: string }>("/conta/entrar", { method: "POST", json: { token } });
      return redirect(r.destino);
    } catch (e) {
      return { entrar, estado: await api<Estado>("/conta/estado"), erro: e instanceof ApiError ? e.message : "Não foi possível entrar.", meus: [], organizo: [] };
    }
  }
  const estado = await api<Estado>("/conta/estado");
  if (!entrar && estado.ativo && !estado.conta) return redirect("/conta/entrar");
  if (entrar && estado.conta) return redirect(url.searchParams.get("destino") || "/conta");
  const erro = url.searchParams.get("erro") === "google" ? "Não foi possível entrar com o Google. Tente de novo ou entre com e-mail e senha." : "";
  const [meus, organizo] = estado.conta && !entrar ? await Promise.all([api<MeuTexto[]>("/conta/submissoes"), api<Organizo[]>("/conta/organizacao")]) : [[], []];
  return { entrar, estado, erro, meus, organizo };
}

export function meta({ matches, location }: Route.MetaArgs) {
  return [{ title: tituloSite(location.pathname.endsWith("/entrar") ? "Entrar" : "Minha área", matches) }, { name: "robots", content: "noindex" }];
}

export default function PaginaConta({ loaderData }: Route.ComponentProps) {
  const { entrar, estado, erro, meus, organizo } = loaderData;
  return (
    <div className="container-site max-w-2xl pt-12 pb-20 sm:pt-16">
      {!estado.ativo ? (
        <p className="text-lg text-terra">Esta área ainda não está aberta.</p>
      ) : entrar || !estado.conta ? (
        <Entrar google={estado.google} erroInicial={erro} />
      ) : (
        <MinhaArea conta={estado.conta} meus={meus} organizo={organizo} />
      )}
    </div>
  );
}

const titulo = "text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-none tracking-[-0.03em]";

type Modo = "entrar" | "cadastro" | "esqueci";

function Entrar({ google, erroInicial }: { google: boolean; erroInicial: string }) {
  const navegar = useNavigate();
  const [modo, setModo] = useState<Modo>("entrar");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState(erroInicial);
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const destino = typeof window === "undefined" ? "/conta" : new URLSearchParams(window.location.search).get("destino") || "/conta";
  const trocar = (m: Modo) => {
    setModo(m);
    setErro("");
    setAviso("");
  };

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setEnviando(true);
    setErro("");
    try {
      if (modo === "entrar") {
        await api("/conta/login", { method: "POST", json: { email, senha } });
        return navegar(destino);
      }
      if (modo === "cadastro") {
        await api("/conta/cadastro", { method: "POST", json: { nome, email, senha } });
        setAviso(`Quase pronto: enviamos um link para ${email}. Abra o e-mail e clique nele para confirmar o cadastro (vale por 15 minutos).`);
      } else {
        await api("/conta/link", { method: "POST", json: { email, destino: "/conta?senha=nova" } });
        setAviso(`Se ${email} tiver cadastro, enviamos um link para criar uma senha nova (vale por 15 minutos).`);
      }
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível enviar. Tente de novo.");
    } finally {
      setEnviando(false);
    }
  }

  const tituloModo = { entrar: "Entrar", cadastro: "Criar cadastro", esqueci: "Esqueci a senha" }[modo];
  return (
    <>
      <h1 className={titulo}>{tituloModo}</h1>
      <p className="mt-4 text-lg text-terra">{modo === "esqueci" ? "Mandamos um link para o seu e-mail; por ele você cria uma senha nova." : "Para enviar e acompanhar seus textos."}</p>
      {google && modo !== "esqueci" && (
        <a href={`/api/conta/google?destino=${encodeURIComponent(destino)}`} className="btn btn-ghost mt-8 w-fit">
          {modo === "cadastro" ? "Cadastrar com o Google" : "Entrar com o Google"}
        </a>
      )}
      {aviso ? (
        <p role="status" className="surgir mt-8 rounded-[1.5rem] bg-lima/40 p-6 text-lg font-semibold text-terra-escura">
          {aviso}
        </p>
      ) : (
        <form onSubmit={enviar} className="mt-8 grid gap-4">
          {google && modo !== "esqueci" && <p className="text-sm font-medium text-terra/80">Ou com e-mail e senha:</p>}
          {modo === "cadastro" && (
            <label className="grid gap-2">
              <span className="text-sm font-medium text-terra/80">Nome completo (como deve sair na publicação)</span>
              <input className="campo" required minLength={2} maxLength={120} autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
            </label>
          )}
          <label className="grid gap-2">
            <span className="text-sm font-medium text-terra/80">E-mail</span>
            <input className="campo" type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          {modo !== "esqueci" && (
            <label className="grid gap-2">
              <span className="text-sm font-medium text-terra/80">{modo === "cadastro" ? "Crie uma senha (8 caracteres ou mais)" : "Senha"}</span>
              <input className="campo" type="password" required minLength={modo === "cadastro" ? 8 : 1} maxLength={200} autoComplete={modo === "cadastro" ? "new-password" : "current-password"} value={senha} onChange={(e) => setSenha(e.target.value)} />
            </label>
          )}
          <button type="submit" className="btn btn-lima w-fit" disabled={enviando}>
            {enviando ? "Enviando…" : { entrar: "Entrar", cadastro: "Criar cadastro", esqueci: "Receber o link" }[modo]}
          </button>
        </form>
      )}
      {erro && (
        <p role="alert" className="surgir mt-4 text-[#b3402e]">
          {erro}
        </p>
      )}
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-terra">
        {modo !== "entrar" && <button type="button" className="underline underline-offset-4" onClick={() => trocar("entrar")}>Já tenho cadastro</button>}
        {modo !== "cadastro" && <button type="button" className="underline underline-offset-4" onClick={() => trocar("cadastro")}>Criar cadastro</button>}
        {modo === "entrar" && <button type="button" className="underline underline-offset-4" onClick={() => trocar("esqueci")}>Esqueci a senha</button>}
      </p>
    </>
  );
}

/** Senha da conta: criar (quem entrou pelo Google ou pelo link de "esqueci a senha") ou trocar. */
function Senha() {
  const nova = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("senha") === "nova";
  const [senha, setSenha] = useState("");
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    try {
      await api("/conta/senha", { method: "PUT", json: { senha } });
      setSenha("");
      setAviso("Senha salva.");
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível salvar.");
    }
  }
  return (
    <form onSubmit={salvar} className={`grid gap-4 ${nova ? "mt-8 rounded-[1.5rem] bg-lima/30 p-6" : "mt-10"}`}>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-terra/80">{nova ? "Crie a sua senha nova (8 caracteres ou mais)" : "Senha nova (8 caracteres ou mais)"}</span>
        <input className="campo" type="password" required minLength={8} maxLength={200} autoComplete="new-password" autoFocus={nova} value={senha} onChange={(e) => setSenha(e.target.value)} />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className="btn btn-lima w-fit">
          Salvar senha
        </button>
        {aviso && <span role="status" className="text-terra">{aviso}</span>}
        {erro && <span role="alert" className="text-[#b3402e]">{erro}</span>}
      </div>
    </form>
  );
}

const dia = (s: string) => fmtData(s, { day: "numeric", month: "short", year: "numeric" });

function MinhaArea({ conta, meus, organizo }: { conta: NonNullable<Estado["conta"]>; meus: MeuTexto[]; organizo: Organizo[] }) {
  const navegar = useNavigate();
  const { revalidate } = useRevalidator();
  const [nome, setNome] = useState(conta.nome);
  const [aviso, setAviso] = useState("");
  const [apagando, setApagando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    await api("/conta/perfil", { method: "PUT", json: { nome } });
    setAviso("Nome salvo.");
    revalidate();
  }
  const sair = async () => {
    await api("/conta/sair", { method: "POST" });
    navegar("/");
  };
  const apagar = async () => {
    await api("/conta/apagar", { method: "POST" });
    navegar("/");
  };

  return (
    <>
      <h1 className={titulo}>Minha área</h1>
      <p className="mt-4 text-lg text-terra">
        Você entrou como <strong>{conta.email}</strong>.
      </p>
      {(conta.papel === "editor" || conta.papel === "admin") && (
        <a href="/admin" className="btn btn-lima mt-6 w-fit">
          Abrir o painel
        </a>
      )}
      {typeof window !== "undefined" && new URLSearchParams(window.location.search).get("senha") === "nova" && <Senha />}

      {organizo.map((ch) => (
        <section key={ch.id} className="mt-12">
          <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">Chamada que você organiza</h2>
          <p className="mt-1 text-2xl font-bold text-terra-escura">{ch.titulo}</p>
          {ch.submissoes.length === 0 ? (
            <p className="mt-3 text-terra">Nenhum texto recebido ainda.</p>
          ) : (
            <ul className="mt-4 border-t border-linha">
              {ch.submissoes.map((s) => (
                <li key={s.id} className="border-b border-linha">
                  <Link to={`/conta/textos/${s.id}`} className="grid gap-1 py-4">
                    <span className="font-semibold text-terra-escura">{s.titulo}</span>
                    <span className="text-sm text-terra">
                      {s.autor || s.email} · {dia(s.enviado)} · {SITUACAO[s.situacao] ?? s.situacao}
                      {s.situacao === "aprovado" && (s.pagamento === "pago" ? " · pago" : !s.noLivro && " · pagamento pendente")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {ch.submissoes.some((s) => s.noLivro) && <MontarLivro chamada={ch} />}
        </section>
      ))}

      <section className="mt-12">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">Meus textos</h2>
        {meus.length === 0 ? (
          <p className="mt-3 text-terra">Os textos que você enviar para as chamadas vão aparecer aqui.</p>
        ) : (
          <ul className="mt-4 border-t border-linha">
            {meus.map((s) => (
              <li key={s.id} className="border-b border-linha">
                <Link to={`/conta/textos/${s.id}`} className="grid gap-1 py-4">
                  <span className="font-semibold text-terra-escura">{s.titulo}</span>
                  <span className="text-sm text-terra">
                    {s.chamada} · {dia(s.enviado)} · {SITUACAO[s.situacao] ?? s.situacao}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={salvar} className="mt-10 grid gap-4">
        <label className="grid gap-2">
          <span className="text-sm font-medium text-terra/80">Seu nome completo (como deve sair na publicação)</span>
          <input className="campo" required maxLength={120} autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" className="btn btn-lima w-fit">
            Salvar nome
          </button>
          {aviso && (
            <span role="status" className="text-terra">
              {aviso}
            </span>
          )}
        </div>
      </form>

      {!(typeof window !== "undefined" && new URLSearchParams(window.location.search).get("senha") === "nova") && <Senha />}

      <div className="mt-14 flex flex-wrap gap-4 border-t border-linha pt-8">
        <button type="button" className="btn btn-ghost" onClick={sair}>
          Sair
        </button>
        {apagando ? (
          <span className="flex flex-wrap items-center gap-3">
            <span className="text-terra">Apagar a conta e tudo o que ela tem? Não dá para desfazer.</span>
            <button type="button" className="btn btn-ghost text-[#b3402e]" onClick={apagar}>
              Sim, apagar
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setApagando(false)}>
              Não
            </button>
          </span>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setApagando(true)}>
            Apagar minha conta
          </button>
        )}
      </div>
    </>
  );
}

/** Livro final: ordem dos textos prontos (aprovados e pagos), artigo dos organizadores, nota e prefácio; baixa o Word. */
function MontarLivro({ chamada }: { chamada: Organizo }) {
  const prontos = chamada.submissoes.filter((s) => s.noLivro);
  const [aberto, setAberto] = useState(false);
  const [ordem, setOrdem] = useState(() => prontos.map((s) => s.id));
  const [nosso, setNosso] = useState(false);
  const [fase, setFase] = useState<"" | "gerando">("");
  const [erro, setErro] = useState("");
  const lista = nosso ? (ordem.includes("organizadores") ? ordem : ["organizadores", ...ordem]) : ordem.filter((id) => id !== "organizadores");
  const nomeDe = (id: string) => (id === "organizadores" ? "Artigo dos organizadores" : (prontos.find((s) => s.id === id)?.titulo ?? id));
  const mover = (i: number, d: -1 | 1) => {
    const n = [...lista];
    [n[i], n[i + d]] = [n[i + d]!, n[i]!];
    setOrdem(n);
  };
  async function gerar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const f = new FormData(ev.currentTarget);
    const dados = Object.fromEntries(["subtitulo", "organizadores", "nota", "prefacio", "tituloOrganizadores", "autoresOrganizadores"].map((k) => [k, String(f.get(k) ?? "")]));
    const envio = new FormData();
    envio.set("dados", JSON.stringify({ ...dados, ordem: lista }));
    const arq = f.get("arquivo");
    if (nosso && arq instanceof File && arq.size) envio.set("arquivo", arq);
    setFase("gerando");
    setErro("");
    try {
      const r = await fetch(`/api/conta/organizacao/${encodeURIComponent(chamada.id)}/livro`, { method: "POST", body: envio, credentials: "same-origin" });
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { erro?: string } | null)?.erro ?? "Não foi possível gerar o livro.");
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: `${chamada.titulo}.docx` });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível gerar o livro.");
    } finally {
      setFase("");
    }
  }
  if (!aberto)
    return (
      <button type="button" className="btn btn-ghost mt-6 w-fit" onClick={() => setAberto(true)}>
        Montar o livro em Word ({prontos.length} {prontos.length === 1 ? "texto pronto" : "textos prontos"})
      </button>
    );
  const rotulo = "text-sm font-medium text-terra/80";
  return (
    <form onSubmit={gerar} className="mt-6 grid gap-5 rounded-[1.5rem] bg-lima/30 p-6">
      <h3 className="text-xl font-bold text-terra-escura">Montar o livro</h3>
      <p className="text-terra">Entram os textos aprovados{chamada.submissoes.some((s) => s.pagamento) ? " e pagos" : ""}, na última versão. Arrume a ordem; o Word sai com folha de rosto, sumário, nota, prefácio e capítulos.</p>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={nosso} onChange={(e) => setNosso(e.target.checked)} />
        <span>Incluir um artigo dos organizadores</span>
      </label>
      {nosso && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1">
            <span className={rotulo}>Título do artigo</span>
            <input name="tituloOrganizadores" className="campo" maxLength={300} />
          </label>
          <label className="grid gap-1">
            <span className={rotulo}>Autores do artigo</span>
            <input name="autoresOrganizadores" className="campo" maxLength={500} />
          </label>
          <label className="grid gap-1 sm:col-span-2">
            <span className={rotulo}>Arquivo em Word (.docx)</span>
            <input name="arquivo" type="file" required accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" />
          </label>
        </div>
      )}
      <div className="grid gap-1">
        <span className={rotulo}>Ordem dos capítulos</span>
        <ol className="border-t border-linha">
          {lista.map((id, i) => (
            <li key={id} className="flex items-center gap-3 border-b border-linha py-2">
              <span className="w-6 text-right text-terra">{i + 1}.</span>
              <span className="flex-1 text-terra-escura">{nomeDe(id)}</span>
              <button type="button" className="btn btn-ghost px-3 py-1" disabled={i === 0} onClick={() => mover(i, -1)} aria-label={`Subir ${nomeDe(id)}`}>
                ↑
              </button>
              <button type="button" className="btn btn-ghost px-3 py-1" disabled={i === lista.length - 1} onClick={() => mover(i, 1)} aria-label={`Descer ${nomeDe(id)}`}>
                ↓
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1">
          <span className={rotulo}>Subtítulo do livro (se houver)</span>
          <input name="subtitulo" className="campo" maxLength={300} />
        </label>
        <label className="grid gap-1">
          <span className={rotulo}>Nomes dos organizadores</span>
          <input name="organizadores" className="campo" maxLength={500} />
        </label>
      </div>
      <label className="grid gap-1">
        <span className={rotulo}>Nota dos organizadores (pode deixar para escrever no Word)</span>
        <textarea name="nota" className="campo min-h-32" maxLength={50000} />
      </label>
      <label className="grid gap-1">
        <span className={rotulo}>Prefácio (pode deixar para escrever no Word)</span>
        <textarea name="prefacio" className="campo min-h-32" maxLength={50000} />
      </label>
      <button type="submit" className="btn btn-lima w-fit" disabled={fase === "gerando"}>
        {fase === "gerando" ? "Gerando…" : "Gerar o livro em Word"}
      </button>
      {erro && <p className="text-[#b3402e]">{erro}</p>}
    </form>
  );
}
