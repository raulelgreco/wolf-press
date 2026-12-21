// Leitura de um texto enviado a uma chamada (autor ou organizador). Os grifos e a decisão entram aqui na etapa 3.
import { Link, redirect } from "react-router";
import type { Route } from "./+types/conta-texto";
import { api, ApiError, fmtData, tituloSite } from "../api";
import { SITUACAO } from "./conta";

type Texto = { id: string; titulo: string; resumo: string; coautores: string; situacao: string; chamada: string; autor: string; email: string; enviado: string; versao: number; html: string; papel: "autor" | "organizador" };

export async function clientLoader({ params }: Route.ClientLoaderArgs) {
  try {
    return { texto: await api<Texto>(`/conta/submissoes/${encodeURIComponent(params.id)}`) };
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return redirect(`/conta/entrar?destino=/conta/textos/${params.id}`);
    throw e;
  }
}

export function meta({ matches, loaderData }: Route.MetaArgs) {
  return [{ title: tituloSite(loaderData?.texto.titulo ?? "Texto", matches) }, { name: "robots", content: "noindex" }];
}

export default function TextoEnviado({ loaderData: { texto: t } }: Route.ComponentProps) {
  return (
    <div className="container-site max-w-3xl pt-10 pb-20 sm:pt-14">
      <Link to="/conta" className="text-sm text-mar-escuro underline">
        ‹ Minha área
      </Link>
      <p className="mt-6 text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">{t.chamada}</p>
      <h1 className="mt-2 text-[clamp(2rem,4.5vw,3rem)] font-bold leading-tight tracking-[-0.02em] text-terra-escura">{t.titulo}</h1>
      <p className="mt-3 text-terra">
        {t.autor || t.email}
        {t.coautores && `, com ${t.coautores}`} · enviado em {fmtData(t.enviado, { day: "numeric", month: "long", year: "numeric" })} · versão {t.versao}
      </p>
      <p className="mt-4 inline-block rounded-full bg-creme px-3 py-1 text-sm font-semibold text-terra-escura">{SITUACAO[t.situacao] ?? t.situacao}</p>

      <div className="mt-6 flex flex-wrap gap-3">
        <a href={`/api/conta/submissoes/${t.id}/arquivo`} className="btn btn-ghost">
          Baixar o Word
        </a>
      </div>

      <section className="mt-10 rounded-[1.5rem] bg-creme/60 p-6">
        <h2 className="text-sm font-semibold uppercase tracking-[0.12em] text-mar-escuro">Resumo</h2>
        <p className="mt-2 whitespace-pre-line text-terra-escura">{t.resumo}</p>
      </section>

      {/* HTML feito pelo servidor a partir do Word (worker/docx.ts): só as marcas que ele mesmo escreve, texto escapado. */}
      <article className="prosa texto-enviado mt-10" dangerouslySetInnerHTML={{ __html: t.html }} />
    </div>
  );
}
