import { useState } from "react";
import { Link } from "react-router";
import type { Route } from "./+types/noticias";
import { api, fmtData, mediaUrl, qLang, type Post, tituloSite } from "../api";
import { DICT, isLang, useT } from "../i18n";
import { Assunto } from "../components/tema";
import { Emblema } from "../components/identidade";
import { Reveal } from "../components/reveal";
import { useSecao } from "../components/menu";
import { Titulo, Vazio } from "../components/titulo";

/** Acervo: todas as matérias, uma embaixo da outra, com foto, título e o resumo feito pela IA. */
const PAGINA = 20;
type Lista = { posts: Post[]; more: boolean };

export const clientLoader = ({ params }: Route.ClientLoaderArgs) => api<Lista>(`/posts?limit=${PAGINA}${qLang(params.lang, "&")}`);
export const meta = ({ params, matches }: { params: { lang?: string }; matches: readonly unknown[] }) => [{ title: tituloSite(DICT[isLang(params.lang) ? params.lang : "pt"].noticias, matches) }];

function Linha({ p }: { p: Post }) {
  const { t, to, locale } = useT();
  const resumo = p.resumoIa || p.excerpt;
  return (
    <li>
      <Link
        to={to(`/materias/${p.slug}`)}
        viewTransition
        className="group grid gap-5 border-b border-linha py-8 transition-transform duration-200 ease-[var(--ease-out)] active:scale-[0.995] sm:grid-cols-[minmax(0,18rem)_1fr] sm:gap-8"
      >
        <div className="aspect-[16/10] overflow-hidden rounded-2xl bg-creme">
          {p.cover ? (
            <img
              src={mediaUrl(p.cover)}
              alt=""
              loading="lazy"
              className="size-full object-cover transition-transform duration-700 ease-[var(--ease-out)] [@media(hover:hover)]:group-hover:scale-[1.04]"
              style={{ viewTransitionName: `capa-${p.id}` }}
            />
          ) : (
            <span className="grid size-full place-items-center">
              <Emblema size={72} className="opacity-60" />
            </span>
          )}
        </div>
        <div className="self-center">
          <p className="text-sm font-medium text-mar-escuro">
            <Assunto p={p} />
            <time dateTime={p.publishedAt ?? undefined}>{fmtData(p.publishedAt, undefined, locale)}</time>
          </p>
          <h2 className="mt-2 text-[clamp(1.35rem,2.2vw,1.85rem)] font-bold leading-tight tracking-[-0.02em] text-balance">
            <span className="grifo" style={{ viewTransitionName: `titulo-${p.id}` }}>
              {p.title}
            </span>
          </h2>
          {resumo && <p className="mt-3 max-w-4xl font-[family-name:var(--font-texto)] text-[1.05rem] leading-relaxed text-terra text-pretty">{resumo}</p>}
          {p.resumoIa && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-lima-clara/60 px-2.5 py-0.5 text-xs font-semibold text-terra-escura">
              <svg aria-hidden viewBox="0 0 16 16" className="size-3" fill="currentColor">
                <path d="M8 0l1.8 6.2L16 8l-6.2 1.8L8 16l-1.8-6.2L0 8l6.2-1.8z" />
              </svg>
              {t.resumoIa}
            </p>
          )}
        </div>
      </Link>
    </li>
  );
}

export default function Noticias({ loaderData }: Route.ComponentProps) {
  const { t, q } = useT();
  const sec = useSecao("noticias");
  const [lista, setLista] = useState<Lista>(loaderData);
  // Ao trocar de idioma o loader traz outra lista; recomeça dela.
  const [origem, setOrigem] = useState(loaderData);
  if (origem !== loaderData) {
    setOrigem(loaderData);
    setLista(loaderData);
  }
  const [carregando, setCarregando] = useState(false);

  async function mais() {
    setCarregando(true);
    try {
      const r = await api<Lista>(`/posts?limit=${PAGINA}&offset=${lista.posts.length}${q ? `&${q}` : ""}`);
      setLista((l) => ({ posts: [...l.posts, ...r.posts], more: r.more }));
    } finally {
      setCarregando(false);
    }
  }

  return (
    <>
      <Titulo texto={sec.texto(t.acervoTexto)}>{sec.nome(t.noticias)}</Titulo>
      {lista.posts.length === 0 ? (
        <Vazio>{t.proximas}</Vazio>
      ) : (
        <div className="container-site pb-16">
          <Reveal as="ul" className="border-t border-linha">
            {lista.posts.map((p) => (
              <Linha key={p.id} p={p} />
            ))}
          </Reveal>
          {lista.more && (
            <button className="btn btn-ghost mt-10" onClick={mais} disabled={carregando} aria-busy={carregando}>
              {carregando ? t.carregando : t.maisMaterias}
            </button>
          )}
        </div>
      )}
    </>
  );
}
