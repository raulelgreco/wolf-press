// Área do autor (chamadas para publicação): /conta/entrar (Google ou link no e-mail) e /conta (minha área).
// shortcut: textos só em português; traduzir quando alguma editora abrir chamadas em outro idioma.
import { useState, type FormEvent } from "react";
import { Link, redirect, useNavigate, useRevalidator } from "react-router";
import type { Route } from "./+types/conta";
import { api, ApiError, fmtData, tituloSite } from "../api";

type Estado = { ativo: boolean; google: boolean; conta: { id: string; email: string; nome: string } | null };
type MeuTexto = { id: string; titulo: string; situacao: string; enviado: string; chamada: string };
type Organizo = { id: string; titulo: string; prazo: string; submissoes: { id: string; titulo: string; situacao: string; enviado: string; autor: string; email: string; pagamento: string | null }[] };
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
  const erro = url.searchParams.get("erro") === "google" ? "Não foi possível entrar com o Google. Tente de novo ou use o link no e-mail." : "";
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

function Entrar({ google, erroInicial }: { google: boolean; erroInicial: string }) {
  const [estado, setEstado] = useState<"" | "enviando" | "enviado">("");
  const [erro, setErro] = useState(erroInicial);
  const [email, setEmail] = useState("");
  const destino = typeof window === "undefined" ? "/conta" : new URLSearchParams(window.location.search).get("destino") || "/conta";

  async function pedir(e: FormEvent) {
    e.preventDefault();
    setEstado("enviando");
    setErro("");
    try {
      await api("/conta/link", { method: "POST", json: { email, destino } });
      setEstado("enviado");
    } catch (e) {
      setErro(e instanceof ApiError ? e.message : "Não foi possível enviar. Tente de novo.");
      setEstado("");
    }
  }

  return (
    <>
      <h1 className={titulo}>Entrar</h1>
      <p className="mt-4 text-lg text-terra">Para enviar e acompanhar seus textos. Não precisa criar senha.</p>
      {google && (
        <a href={`/api/conta/google?destino=${encodeURIComponent(destino)}`} className="btn btn-ghost mt-8 w-fit">
          Entrar com o Google
        </a>
      )}
      {estado === "enviado" ? (
        <p role="status" className="surgir mt-8 rounded-[1.5rem] bg-lima/40 p-6 text-lg font-semibold text-terra-escura">
          Enviamos um link para {email}. Abra o e-mail e clique no link (vale por 15 minutos).
        </p>
      ) : (
        <form onSubmit={pedir} className="mt-8 grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-medium text-terra/80">{google ? "Ou receba um link no seu e-mail" : "Seu e-mail"}</span>
            <input className="campo" type="email" required maxLength={200} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button type="submit" className="btn btn-lima w-fit" disabled={estado === "enviando"}>
            {estado === "enviando" ? "Enviando…" : "Receber o link"}
          </button>
        </form>
      )}
      {erro && (
        <p role="alert" className="surgir mt-4 text-[#b3402e]">
          {erro}
        </p>
      )}
    </>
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
                      {s.situacao === "aprovado" && (s.pagamento === "pago" ? " · pago" : " · pagamento pendente")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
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
