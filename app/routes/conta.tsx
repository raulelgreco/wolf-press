// Área do autor (chamadas para publicação): /conta/entrar (Google ou e-mail e senha; cadastro e "esqueci a senha") e /conta (minha área).
// Limite conhecido: textos só em português; traduzir quando alguma editora abrir chamadas em outro idioma.
import { useState, type FormEvent } from "react";
import { Link, redirect, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/conta";
import { api, ApiError, fmtData, tituloSite } from "../api";
import { AceiteTermos, CamposAutor, type DadosAutor } from "../components/perfil-autor";

type Estado = { ativo: boolean; conta: ({ id: string; email: string; papel: string; completo: boolean; termos_em: string | null } & DadosAutor) | null };
type MeuTexto = { id: string; titulo: string; situacao: string; enviado: string; chamada: string };
type Organizo = { id: string; titulo: string; prazo: string; submissoes: { id: string; titulo: string; situacao: string; enviado: string; autor: string; email: string; pagamento: string | null; noLivro: boolean }[] };
export const SITUACAO: Record<string, string> = {
  enviado: "Aguardando avaliação",
  recusado: "Recusado",
  aprovado_modificacoes: "Aprovado com modificações",
  aprovado: "Aprovado",
};

export async function clientLoader() {
  const estado = await api<Estado>("/conta/estado");
  if (estado.ativo && !estado.conta) return redirect("/conta/entrar");
  const [meus, organizo] = estado.conta ? await Promise.all([api<MeuTexto[]>("/conta/submissoes"), api<Organizo[]>("/conta/organizacao")]) : [[], []];
  return { estado, meus, organizo };
}

export function meta({ matches }: Route.MetaArgs) {
  return [{ title: tituloSite("Minha área", matches) }, { name: "robots", content: "noindex" }];
}

export default function PaginaConta({ loaderData }: Route.ComponentProps) {
  const { estado, meus, organizo } = loaderData;
  return (
    <div className="container-site max-w-2xl pt-12 pb-20 sm:pt-16">
      {!estado.ativo ? (
        <p className="text-lg text-terra">Esta área ainda não está aberta.</p>
      ) : !estado.conta ? null : (
        <MinhaArea conta={estado.conta} meus={meus} organizo={organizo} />
      )}
    </div>
  );
}

const titulo = "text-[clamp(2.25rem,5vw,3.5rem)] font-bold leading-none tracking-[-0.03em]";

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
  const [dados, setDados] = useState<DadosAutor>({ nome: conta.nome, cpf: conta.cpf, telefone: conta.telefone, instituicao: conta.instituicao, titulacao: conta.titulacao, lattes: conta.lattes, orcid: conta.orcid });
  const [termos, setTermos] = useState(false);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [aviso, setAviso] = useState("");
  const [apagando, setApagando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErros({});
    try {
      await api("/conta/perfil", { method: "PUT", json: { ...dados, termos } });
      setAviso("Dados salvos.");
      revalidate();
    } catch (e) {
      setAviso(e instanceof ApiError ? e.message : "Não foi possível salvar.");
      if (e instanceof ApiError) setErros(e.campos);
    }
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
      {!conta.completo && (
        <a href="#dados" className="mt-6 block rounded-[1.25rem] bg-lima/35 p-5 font-semibold text-terra-escura">
          Complete os seus dados (CPF, telefone, instituição e titulação) para se inscrever nas chamadas.
        </a>
      )}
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

      <form id="dados" onSubmit={salvar} className="mt-12 grid gap-4 sm:grid-cols-2">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro sm:col-span-2">Seus dados</h2>
        <CamposAutor v={dados} muda={(k, v) => setDados((d) => ({ ...d, [k]: v }))} erros={erros} />
        {!conta.termos_em && <AceiteTermos marcado={termos} muda={setTermos} />}
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <button type="submit" className="btn btn-lima w-fit">
            Salvar dados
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
